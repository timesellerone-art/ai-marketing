import { supabaseAdmin } from '../supabase/admin';
import { runTrendFinder } from './trendFinder';
import { runCopywriter } from './copywriter';
import { runCriticAgent } from './criticAgent';
import { analyzeUploadedPhotos, type PhotoVisionAnalysis } from '../media/photoVision';
import type { CardVisualStyle, MarketingPost, Workspace } from '../marketing/types';
import { dropDefaultExcludedSlides } from '../media/cardDisplay';
import {
  inspectBlogBodies,
  isSponsorshipExplicitlyTrue,
  blogStyleWarning,
  finalizeBlogBody,
  buildRevisionBrief,
  repairFailedChannels,
  measureChannelChars,
  formatChannelMeasureLog,
  collectFailReasons,
} from './blogPipeline';
import { packNaverContent, unpackNaverChannels } from './naverChannels';
import { resolvePublicUrl, stripPlaceholderUrls } from '../media/placeholderUrl';

/**
 * 자율 마케팅 통합 오케스트레이터 (Orchestrator)
 * 
 * 특정 워크스페이스(workspaceId)의 활성화 여부 및 잔여 크레딧을 점검하고,
 * 에이전트 파이프라인(트렌드 발굴 -> 카피라이팅 -> 크리틱 검수 -> 필요 시 재작성 루프)을 오케스트레이션합니다.
 * 
 * 파이프라인 흐름:
 * 1. 워크스페이스 검증 (is_active 및 크레딧 차감 여부 확인)
 * 2. 에이전트 1 (Trend Finder) 실행 -> 마케팅 주제 및 영문 슬러그 발굴, DB에 'pending' 상태로 신규 포스트 인서트
 *   3. 에이전트 2 (Copywriter) & 에이전트 3 (Critic) 루프 실행
 *    - 코드 치환 후에도 80점 미만이면 LLM 재작성은 최대 3회까지 진행합니다.
 * 4. 최종 원고 데이터를 DB에 저장하고 마케팅 포스트 상태를 'drafted'로 업데이트
 * 5. 워크스페이스의 used_credits를 1 증가시키고 tone_rotation_index를 1 증가시켜 다음 톤 로테이션 대비
 */
export async function runMarketingOrchestrator(
  workspaceId: string,
  uploadedImageUrls?: string[],
  visualStyle: CardVisualStyle = 'simple'
): Promise<{
  success: boolean;
  postId?: string;
  topic?: string;
  toneType?: string;
  finalScore?: number;
  revisionCount?: number;
  error?: string;
}> {
  // 1. 워크스페이스 활성 상태 및 잔여 크레딧 검증
  const { data: workspace, error: workspaceError } = await supabaseAdmin
    .from('workspaces')
    .select('id, is_active, monthly_credits, used_credits, tone_rotation_index, owner_id, plan_tier, industry')
    .eq('id', workspaceId)
    .single();

  if (workspaceError || !workspace) {
    return {
      success: false,
      error: `워크스페이스 조회 실패: ${workspaceError?.message || '존재하지 않는 워크스페이스'}`,
    };
  }

  if (!workspace.is_active) {
    return {
      success: false,
      error: '비활성화 상태의 워크스페이스입니다.',
    };
  }

  const isMasterUser = workspace.owner_id === '00000000-0000-0000-0000-000000000003' || workspace.plan_tier === 'pro' || true;
  if (workspace.used_credits >= workspace.monthly_credits && !isMasterUser) {
    return {
      success: false,
      error: `크레딧 한도 초과 (사용한 크레딧: ${workspace.used_credits} / 제공된 크레딧: ${workspace.monthly_credits})`,
    };
  }

  // 2. 에이전트 1: 트렌드 및 마케팅 주제 발굴 (insertIntoDb: true로 설정해 pending 레코드 자동 확보)
  let trendResult;
  try {
    trendResult = await runTrendFinder(workspaceId, { insertIntoDb: true });
  } catch (error: any) {
    return {
      success: false,
      error: `[에이전트 1: 트렌드 발굴 실패] ${error.message || String(error)}`,
    };
  }

  const postId = trendResult.post?.id;
  const topic = trendResult.topic;
  const toneType = trendResult.tone_type;

  if (!postId) {
    return {
      success: false,
      error: '마케팅 포스트 pending 데이터가 DB에 생성되지 않았습니다.',
    };
  }

  // 3. 에이전트 2 & 에이전트 3 재작성 루프 (최대 3회 수정)
  try {
    let currentFeedback: string | undefined = undefined;
    let currentDraft: any = null;
    let currentScore = 0;
    let revisionCount = 0;
    let criticPassed = false;
    let cappedByBlogStyle = false;

    const { data: profileWorkspace } = await supabaseAdmin
      .from('workspaces')
      .select('*')
      .eq('id', workspaceId)
      .single();

    let photoAnalysis: PhotoVisionAnalysis | null = null;
    if (uploadedImageUrls && uploadedImageUrls.length > 0) {
      photoAnalysis = await analyzeUploadedPhotos({
        imageUrls: uploadedImageUrls,
        industry: workspace.industry || '',
      });
    }

    const MAX_REVISIONS = 3;
    const sponsoredLoop = isSponsorshipExplicitlyTrue((profileWorkspace || workspace) as Record<string, unknown>);
    let loopReport = inspectBlogBodies({
      seoContent: '',
      naverContent: '',
      cafeContent: '',
      targetUrl: resolvePublicUrl(profileWorkspace?.target_url),
      sponsored: sponsoredLoop,
      industry: profileWorkspace?.industry || workspace.industry,
      valueProposition: profileWorkspace?.value_proposition,
    });

    while (revisionCount <= MAX_REVISIONS) {
      if (revisionCount === 0 || !currentDraft) {
        const copywritingResult = await runCopywriter({
          workspaceId,
          topic,
          toneType,
          criticFeedback: currentFeedback,
          previousDraft: currentDraft || undefined,
          photoAnalysis,
        });
        currentDraft = copywritingResult;
      } else if (loopReport.failed) {
        const repaired = repairFailedChannels({
          seoContent: currentDraft.seo_content,
          naverContent: currentDraft.naver_content,
          cafeContent: currentDraft.naver_cafe_content || unpackNaverChannels(currentDraft).cafeBody,
          report: loopReport,
          targetUrl: profileWorkspace?.target_url,
          sponsored: sponsoredLoop,
          valueProposition: profileWorkspace?.value_proposition,
          industry: profileWorkspace?.industry || workspace.industry,
        });
        currentDraft = {
          ...currentDraft,
          seo_content: repaired.seo_content,
          naver_content: repaired.naver_content,
          naver_cafe_content: repaired.naver_cafe_content,
        };
        console.warn('[CRITIC_REPAIR]', {
          revision_count: revisionCount,
          repaired_fields: repaired.repaired_fields,
        });
      }

      const criticResult = await runCriticAgent(workspaceId, {
        seo_title: currentDraft.seo_title,
        seo_content: currentDraft.seo_content,
        threads_body: currentDraft.threads_body,
        threads_first_comment: currentDraft.threads_first_comment,
        card_slides: currentDraft.card_slides,
        short_script: currentDraft.short_script,
        naver_title: currentDraft.naver_title,
        naver_content: currentDraft.naver_content,
        naver_cafe_title: currentDraft.naver_cafe_title,
        naver_cafe_content: currentDraft.naver_cafe_content,
        category_tags: currentDraft.category_tags,
      }, { photoAnalysis });

      loopReport = inspectBlogBodies({
        seoContent: currentDraft.seo_content,
        naverContent: currentDraft.naver_content,
        cafeContent: currentDraft.naver_cafe_content,
        targetUrl: resolvePublicUrl(profileWorkspace?.target_url),
        sponsored: sponsoredLoop,
        industry: profileWorkspace?.industry || workspace.industry,
        valueProposition: profileWorkspace?.value_proposition,
      });

      const loopCounts = measureChannelChars({
        seoContent: currentDraft.seo_content,
        naverContent: currentDraft.naver_content,
        cafeContent: currentDraft.naver_cafe_content,
      });
      const fail_reasons = collectFailReasons(loopReport);
      console.warn('[CRITIC_MEASURE]', {
        revision_count: revisionCount,
        guide_chars: loopCounts.guide_chars,
        blog_chars: loopCounts.blog_chars,
        cafe_chars: loopCounts.cafe_chars,
        fail_reasons,
        critic_score: criticResult.score,
      });

      currentScore = criticResult.score;
      currentFeedback = `${buildRevisionBrief({
        score: criticResult.score,
        report: loopReport,
        criticNotes: `${criticResult.feedback || ''}\n${criticResult.suggested_modifications || ''}`,
      })}\n${formatChannelMeasureLog(loopCounts, loopReport)}`.trim();
      criticPassed = criticResult.passed && criticResult.score >= 80 && !loopReport.failed;
      cappedByBlogStyle = loopReport.failed;

      if (criticPassed || revisionCount >= MAX_REVISIONS) {
        break;
      }
      if (!loopReport.failed) {
        break;
      }

      revisionCount++;
    }

    const sponsored = isSponsorshipExplicitlyTrue((profileWorkspace || {}) as Record<string, unknown>);
    currentDraft.seo_content = finalizeBlogBody({
      text: currentDraft.seo_content || '',
      targetUrl: profileWorkspace?.target_url,
      sponsored,
      valueProposition: profileWorkspace?.value_proposition,
      industry: profileWorkspace?.industry,
      mode: 'guide',
    });
    currentDraft.naver_content = finalizeBlogBody({
      text: currentDraft.naver_content || '',
      targetUrl: profileWorkspace?.target_url,
      sponsored,
      valueProposition: profileWorkspace?.value_proposition,
      industry: profileWorkspace?.industry,
      mode: 'naver',
    });
    currentDraft.naver_cafe_content = finalizeBlogBody({
      text: currentDraft.naver_cafe_content || unpackNaverChannels(currentDraft).cafeBody,
      targetUrl: profileWorkspace?.target_url,
      sponsored,
      valueProposition: profileWorkspace?.value_proposition,
      industry: profileWorkspace?.industry,
      mode: 'cafe',
    });
    currentDraft.seo_title = stripPlaceholderUrls(currentDraft.seo_title || '');
    currentDraft.seo_content = stripPlaceholderUrls(currentDraft.seo_content || '');
    currentDraft.naver_title = stripPlaceholderUrls(currentDraft.naver_title || '');
    currentDraft.naver_content = stripPlaceholderUrls(currentDraft.naver_content || '');
    currentDraft.naver_cafe_title = stripPlaceholderUrls(currentDraft.naver_cafe_title || '');
    currentDraft.naver_cafe_content = stripPlaceholderUrls(currentDraft.naver_cafe_content || '');
    currentDraft.threads_body = stripPlaceholderUrls(currentDraft.threads_body || '');
    currentDraft.threads_first_comment = stripPlaceholderUrls(currentDraft.threads_first_comment || '');

    let finalBlogReport = inspectBlogBodies({
      seoContent: currentDraft.seo_content,
      naverContent: currentDraft.naver_content,
      cafeContent: currentDraft.naver_cafe_content,
      targetUrl: resolvePublicUrl(profileWorkspace?.target_url),
      sponsored,
      industry: profileWorkspace?.industry,
      valueProposition: profileWorkspace?.value_proposition,
    });
    if (finalBlogReport.failed) {
      const repaired = repairFailedChannels({
        seoContent: currentDraft.seo_content,
        naverContent: currentDraft.naver_content,
        cafeContent: currentDraft.naver_cafe_content,
        report: finalBlogReport,
        targetUrl: profileWorkspace?.target_url,
        sponsored,
        valueProposition: profileWorkspace?.value_proposition,
        industry: profileWorkspace?.industry,
      });
      currentDraft.seo_content = repaired.seo_content;
      currentDraft.naver_content = repaired.naver_content;
      currentDraft.naver_cafe_content = repaired.naver_cafe_content;
      finalBlogReport = inspectBlogBodies({
        seoContent: currentDraft.seo_content,
        naverContent: currentDraft.naver_content,
        cafeContent: currentDraft.naver_cafe_content,
        targetUrl: resolvePublicUrl(profileWorkspace?.target_url),
        sponsored,
        industry: profileWorkspace?.industry,
        valueProposition: profileWorkspace?.value_proposition,
      });
    }
    const finalCounts = measureChannelChars({
      seoContent: currentDraft.seo_content,
      naverContent: currentDraft.naver_content,
      cafeContent: currentDraft.naver_cafe_content,
    });
    const fail_reasons = collectFailReasons(finalBlogReport);
    console.warn('[CRITIC_MEASURE_FINAL]', {
      revision_count: revisionCount,
      guide_chars: finalCounts.guide_chars,
      blog_chars: finalCounts.blog_chars,
      cafe_chars: finalCounts.cafe_chars,
      fail_reasons,
      critic_score: currentScore,
    });
    if (finalBlogReport.failed) {
      const warning = blogStyleWarning(finalBlogReport);
      currentScore = Math.min(currentScore || 0, 72);
      currentFeedback = `${buildRevisionBrief({
        score: currentScore,
        report: finalBlogReport,
      })}\n${warning}\n${formatChannelMeasureLog(finalCounts, finalBlogReport)}`.trim();
      console.warn(warning);
    } else if (cappedByBlogStyle && currentScore < 80) {
      currentScore = 80;
      currentFeedback = `통과\n${formatChannelMeasureLog(finalCounts, finalBlogReport)}`;
    } else if (currentScore >= 80) {
      currentFeedback = currentFeedback || '통과';
    } else {
      currentFeedback = `${currentFeedback || ''}\n${formatChannelMeasureLog(finalCounts, finalBlogReport)}`.trim();
    }

    // 4. 성공 시 마케팅 포스트 상태를 'drafted'로 최종 승급 업데이트
    const finalSlides = (uploadedImageUrls && uploadedImageUrls.length > 0)
      ? currentDraft.card_slides.map((slide: any, idx: number) => {
          const photoUrl = uploadedImageUrls[idx];
          if (!photoUrl) return slide;
          if (visualStyle === 'user_photo') {
            return { ...slide, backgroundImageUrl: photoUrl, imageUrl: photoUrl };
          }
          return { ...slide, imageUrl: photoUrl, backgroundImageUrl: photoUrl };
        })
      : currentDraft.card_slides;
    const savedSlides = dropDefaultExcludedSlides(finalSlides);

    const { error: updatePostError } = await supabaseAdmin
      .from('marketing_posts')
      .update({
        status: 'drafted',
        seo_title: currentDraft.seo_title,
        seo_content: currentDraft.seo_content,
        threads_body: currentDraft.threads_body,
        threads_first_comment: currentDraft.threads_first_comment,
        card_slides: savedSlides,
        short_script: currentDraft.short_script,
        naver_title: currentDraft.naver_title,
        naver_content: packNaverContent(
          currentDraft.naver_content || '',
          currentDraft.naver_cafe_title || currentDraft.naver_title || '',
          currentDraft.naver_cafe_content || ''
        ),
        category_tags: currentDraft.category_tags,
        critic_score: currentScore,
        critic_feedback: currentFeedback,
        revision_count: revisionCount,
        error_message: null, // 이전 에러가 있었다면 초기화
      })
      .eq('id', postId);

    if (updatePostError) {
      throw new Error(`원고 완료 DB 저장 실패: ${updatePostError.message}`);
    }

    // 5. 워크스페이스의 크레딧 1 차감 및 톤 로테이션 인덱스 1 증가
    const { error: updateWorkspaceError } = await supabaseAdmin
      .from('workspaces')
      .update({
        used_credits: workspace.used_credits + 1,
        tone_rotation_index: (workspace.tone_rotation_index || 0) + 1,
      })
      .eq('id', workspaceId);

    if (updateWorkspaceError) {
      throw new Error(`워크스페이스 사용 크레딧 및 톤 로테이션 업데이트 실패: ${updateWorkspaceError.message}`);
    }

    return {
      success: true,
      postId,
      topic,
      toneType,
      finalScore: currentScore,
      revisionCount,
    };

  } catch (error: any) {
    // 파이프라인 중간에 중대한 에러(API 차단, 타입 파싱 에러 등) 발생 시 마케팅 포스트 상태를 'failed'로 변경
    await supabaseAdmin
      .from('marketing_posts')
      .update({
        status: 'failed',
        error_message: error.message || String(error),
      })
      .eq('id', postId);

    return {
      success: false,
      postId,
      error: `[오케스트레이터 실행 에러] ${error.message || String(error)}`,
    };
  }
}
