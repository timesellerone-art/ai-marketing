import { NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/supabase/admin';
import { runMarketingOrchestrator } from '../../../../lib/agents/orchestrator';
import { runMediaPipeline } from '../../../../lib/agents/mediaPipeline';
import { runPublishOrchestrator } from '../../../../lib/publishers/publishOrchestrator';

/**
 * 10분 주기 비동기 Cron API 엔드포인트
 * GET / POST 메소드를 모두 허용하여 Vercel Cron 및 외부 스케줄러를 완벽 지원합니다.
 * 
 * 보안 제어:
 * - Authorization Header가 'Bearer {process.env.CRON_SECRET}'와 일치하는지 철저히 확인합니다.
 * 
 * 순차 실행 파이프라인 (서버리스 런타임 최적화):
 * 1. [원고 기획/검수]: 활성 워크스페이스 중 크레딧이 있고 신규 발행 기회를 맞이한 곳을 자동 분석해 에이전트 1~3(Orchestrator)을 수행하고 'drafted' 포스트를 탄생시킵니다.
 * 2. [미디어 합성]: 'drafted' 원고들을 탐색해 @vercel/og 카드 이미지로 렌더링하고 Storage 업로드 후 'scheduled' 예약 상태로 변경시킵니다 (MediaPipeline).
 * 3. [최종 배포]: 예약 시간이 도래한 'scheduled' 포스트를 Meta Threads, Instagram, YouTube, TikTok 등의 공식 API로 배포합니다 (PublishOrchestrator).
 */
async function handleCronRequest(request: Request) {
  // 1. CRON_SECRET 보안 토큰 검증
  const authHeader = request.headers.get('authorization');
  const cronSecret = process.env.CRON_SECRET;

  if (!cronSecret) {
    console.error('[CRON API ERROR] CRON_SECRET is not configured in server environment variables.');
    return NextResponse.json(
      { error: 'Server misconfiguration: CRON_SECRET is empty.' },
      { status: 500 }
    );
  }

  if (authHeader !== `Bearer ${cronSecret}`) {
    console.warn(`[CRON API UNAUTHORIZED] Unauthorized cron trigger attempt. Auth Header: ${authHeader?.substring(0, 15)}...`);
    return NextResponse.json(
      { error: 'Unauthorized. Invalid or missing CRON_SECRET.' },
      { status: 401 }
    );
  }

  console.log('[CRON API] Authorization verified successfully. Initializing unified marketing pipeline...');

  const cronSummary: {
    timestamp: string;
    stage1_copywriting: {
      processedWorkspaces: number;
      successCount: number;
      failedCount: number;
      details: Array<{ workspaceId: string; success: boolean; topic?: string; error?: string }>;
    };
    stage2_media: {
      totalProcessed: number;
      successCount: number;
      failedCount: number;
    };
    stage3_publishing: {
      totalPublished: number;
      successCount: number;
      failedCount: number;
      publishedUrls: string[];
    };
  } = {
    timestamp: new Date().toISOString(),
    stage1_copywriting: { processedWorkspaces: 0, successCount: 0, failedCount: 0, details: [] },
    stage2_media: { totalProcessed: 0, successCount: 0, failedCount: 0 },
    stage3_publishing: { totalPublished: 0, successCount: 0, failedCount: 0, publishedUrls: [] },
  };

  try {
    // Stage 1: 활성 워크스페이스 발굴 및 기획 에이전트(Orchestrator) 순차 구동
    const { data: workspaces, error: workspaceError } = await supabaseAdmin
      .from('workspaces')
      .select('id, name, used_credits, monthly_credits')
      .eq('is_active', true);

    if (workspaceError) {
      throw new Error(`Failed to load active workspaces for Stage 1: ${workspaceError.message}`);
    }

    const eligibleWorkspaces = (workspaces || []).filter(
      (w) => w.used_credits < w.monthly_credits
    );

    cronSummary.stage1_copywriting.processedWorkspaces = eligibleWorkspaces.length;
    console.log(`[CRON STAGE 1] Eligible workspaces for copywriting auto-generation: ${eligibleWorkspaces.length}`);

    // 크론 주기별로 너무 많은 AI 생성이 동시에 이루어지는 부하를 제어하기 위해,
    // 여기서는 매 10분 크론마다 생성 주기 조건에 맞는 워크스페이스에 대해 순차적으로 에이전트 기획을 구동합니다.
    for (const w of eligibleWorkspaces) {
      try {
        // 이미 오늘(최근 12시간 내) 생성된 글이 있는지 한 번 더 최종 안전 장치로 체크 (중복 발행 제어)
        const twelveHoursAgo = new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString();
        const { data: todayPost } = await supabaseAdmin
          .from('marketing_posts')
          .select('id')
          .eq('workspace_id', w.id)
          .gte('created_at', twelveHoursAgo)
          .limit(1)
          .maybeSingle();

        if (todayPost) {
          console.log(`[CRON STAGE 1] Workspace ${w.id} ("${w.name}") already generated a post in the last 12 hours. Skipping generation.`);
          continue;
        }

        console.log(`[CRON STAGE 1] Launching copywriting & critique orchestrator for workspace: "${w.name}" (${w.id})...`);
        const orchResult = await runMarketingOrchestrator(w.id);

        if (orchResult.success) {
          cronSummary.stage1_copywriting.successCount++;
          cronSummary.stage1_copywriting.details.push({
            workspaceId: w.id,
            success: true,
            topic: orchResult.topic,
          });
        } else {
          cronSummary.stage1_copywriting.failedCount++;
          cronSummary.stage1_copywriting.details.push({
            workspaceId: w.id,
            success: false,
            error: orchResult.error,
          });
        }
      } catch (orchEx: any) {
        console.error(`[CRON STAGE 1 EXCEPTION] Exception in workspace ${w.id}:`, orchEx);
        cronSummary.stage1_copywriting.failedCount++;
        cronSummary.stage1_copywriting.details.push({
          workspaceId: w.id,
          success: false,
          error: orchEx.message || String(orchEx),
        });
      }
    }

    // Stage 2: 'drafted' 포스트 자동 카드뉴스 이미지 합성 및 예약 설정 (Media Pipeline)
    console.log('[CRON STAGE 2] Initiating media generation pipeline...');
    const mediaResult = await runMediaPipeline();
    cronSummary.stage2_media = {
      totalProcessed: mediaResult.totalCount,
      successCount: mediaResult.successCount,
      failedCount: mediaResult.failedCount,
    };

    // Stage 3: 예약 조건이 부합한 scheduled 포스트 실제 SNS 발행 (Publish Orchestrator)
    console.log('[CRON STAGE 3] Initiating SNS publishing orchestrator...');
    const publishResult = await runPublishOrchestrator();
    cronSummary.stage3_publishing = {
      totalPublished: publishResult.totalCount,
      successCount: publishResult.successCount,
      failedCount: publishResult.failedCount,
      publishedUrls: publishResult.results
        .filter((r) => r.success)
        .map((r) => r.postId), // 성공한 포스트 ID 배열 매핑
    };

    console.log('[CRON API FINISHED] Pipeline batch run executed successfully.', cronSummary);
    return NextResponse.json({
      success: true,
      message: 'All cron pipelines processed successfully.',
      data: cronSummary,
    });

  } catch (globalError: any) {
    console.error('[CRON API FATAL GLOBAL EXCEPTION] Cron batch pipeline failed:', globalError);
    return NextResponse.json(
      {
        success: false,
        error: `Fatal error in cron runner: ${globalError.message || String(globalError)}`,
        partialSummary: cronSummary,
      },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  return handleCronRequest(request);
}

export async function POST(request: Request) {
  return handleCronRequest(request);
}
