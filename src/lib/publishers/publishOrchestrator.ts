import { supabaseAdmin } from '../supabase/admin';
import { publishToThreads } from './threadsPublisher';
import { publishToInstagram } from './instagramPublisher';
import { publishShortForm } from './shortFormPublisher';
import type { MarketingPost, Workspace } from '../marketing/types';
import { unpackNaverChannels } from '../agents/naverChannels';

/**
 * SNS 배포 오케스트레이터 (Publish Orchestrator)
 * 
 * 1. DB에서 status='scheduled' 이고 scheduled_at <= 현재시각인 마케팅 포스트들을 스캔합니다.
 * 2. 각 포스트마다:
 *    - 자신의 자체 SEO 블로그 가이드 주소(/guide/{workspaceSlug}/{postSlug})를 확정합니다.
 *    - 연결된 SNS 채널별 퍼블리셔(Threads -> Instagram -> YouTube/TikTok)를 순차 실행합니다.
 *    - 성공한 채널들의 공유 URL 목록을 수집해 published_urls에 기재하고, status='published', published_at을 업데이트합니다.
 *    - 배포 중 중대 실패 상황에 직면하면 status='failed'로 전환하고 error_message를 남겨 개별 차단합니다.
 */
export async function runPublishOrchestrator(): Promise<{
  totalCount: number;
  successCount: number;
  failedCount: number;
  results: Array<{ postId: string; success: boolean; error?: string }>;
}> {
  const nowIso = new Date().toISOString();
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://ai-marketing.vercel.app';

  // 1. 배포 예정 시각이 도래한 scheduled 포스트 스캔
  const { data: scheduledPosts, error: fetchError } = await supabaseAdmin
    .from('marketing_posts')
    .select('*')
    .eq('status', 'scheduled')
    .lte('scheduled_at', nowIso);

  if (fetchError) {
    throw new Error(`[PUBLISH ORCHESTRATOR ERROR] Failed to fetch scheduled posts: ${fetchError.message}`);
  }

  const results: Array<{ postId: string; success: boolean; error?: string }> = [];
  let successCount = 0;
  let failedCount = 0;

  if (!scheduledPosts || scheduledPosts.length === 0) {
    console.log('[PUBLISH ORCHESTRATOR] No scheduled posts found due for publication.');
    return { totalCount: 0, successCount: 0, failedCount: 0, results };
  }

  console.log(`[PUBLISH ORCHESTRATOR] Found ${scheduledPosts.length} posts to publish. Executing platform dispatcher...`);

  // 2. 각 포스트마다 멀티 플랫폼 배포 실행 (개별 트랜잭션 격리)
  for (const post of scheduledPosts as MarketingPost[]) {
    try {
      console.log(`[PUBLISH ORCHESTRATOR] Publishing post ID: ${post.id} ("${post.topic}")...`);

      // 워크스페이스 정보 로드 (슬러그 및 브랜드명 등 획득)
      const { data: workspace, error: workspaceError } = await supabaseAdmin
        .from('workspaces')
        .select('*')
        .eq('id', post.workspace_id)
        .single();

      if (workspaceError || !workspace) {
        throw new Error(`Failed to load workspace info for post ${post.id}: ${workspaceError?.message || 'Not found'}`);
      }

      const castWorkspace = workspace as Workspace;

      // 2.1 자체 SEO 가이드 링크 구성
      const seoGuideUrl = `${baseUrl}/guide/${castWorkspace.slug}/${post.slug}`;
      const publishedUrls: Record<string, string> = {
        seo_guide: seoGuideUrl,
      };

      // 2.2 Threads 게시
      if (post.threads_body) {
        // 첫 댓글이 있고 비어있지 않다면, 그 하단에 SEO 링크를 명시해 클릭을 유도
        const rawComment = post.threads_first_comment || '더 많은 마케팅 가이드는 아래 링크를 확인해 보세요!';
        const commentWithLink = `${rawComment}\n\n🔗 읽어보기: ${seoGuideUrl}`;

        console.log(`[PUBLISH ORCHESTRATOR] Publishing to Threads for post ${post.id}...`);
        const threadsPostUrl = await publishToThreads({
          workspaceId: post.workspace_id,
          threadsBody: post.threads_body,
          threadsFirstComment: commentWithLink,
        });

        if (threadsPostUrl) {
          publishedUrls.threads = threadsPostUrl;
        }
      }

      // 2.3 Instagram 게시 (카드뉴스 Carousel 및 Reels)
      if (post.card_image_urls && post.card_image_urls.length > 0) {
        console.log(`[PUBLISH ORCHESTRATOR] Publishing to Instagram for post ${post.id}...`);
        // 본문에 SEO 가이드 사이트 안내 덧붙임
        const blogBody = unpackNaverChannels(post).blogBody;
        const instagramCaption = `${post.seo_title || post.topic}\n\n${blogBody.substring(0, 150)}...\n\n가이드 보러가기: ${seoGuideUrl}`;

        const instagramResult = await publishToInstagram({
          workspaceId: post.workspace_id,
          cardImageUrls: post.card_image_urls,
          caption: instagramCaption,
          shortVideoUrl: post.short_video_url || undefined,
        });

        if (instagramResult.carouselUrl) {
          publishedUrls.instagram_carousel = instagramResult.carouselUrl;
        }
        if (instagramResult.reelsUrl) {
          publishedUrls.instagram_reels = instagramResult.reelsUrl;
        }
      }

      // 2.4 YouTube Shorts & TikTok 게시 (Pro 숏폼 영상 업로드)
      if (post.short_video_url) {
        console.log(`[PUBLISH ORCHESTRATOR] Publishing Short-Form video to YouTube/TikTok for post ${post.id}...`);
        const ytTitle = post.seo_title || post.topic;
        const ytDesc = `${ytTitle}\n\n상세한 브랜드 정보성 가이드는 아래 아티클에서 읽어보세요!\n🔗 ${seoGuideUrl}`;

        const shortFormResult = await publishShortForm({
          workspaceId: post.workspace_id,
          shortVideoUrl: post.short_video_url,
          title: ytTitle,
          description: ytDesc,
        });

        if (shortFormResult.youtubeUrl) {
          publishedUrls.youtube_shorts = shortFormResult.youtubeUrl;
        }
        if (shortFormResult.tiktokUrl) {
          publishedUrls.tiktok = shortFormResult.tiktokUrl;
        }
      }

      // 2.5 DB 업데이트 (status -> 'published', 발행완료 시각 및 성공 링크 리스트 기입)
      const { error: updatePostError } = await supabaseAdmin
        .from('marketing_posts')
        .update({
          status: 'published',
          published_at: new Date().toISOString(),
          published_urls: publishedUrls,
          error_message: null, // 이전 에러가 있었다면 클렌징
        })
        .eq('id', post.id);

      if (updatePostError) {
        throw new Error(`Failed to update post state to published: ${updatePostError.message}`);
      }

      console.log(`[PUBLISH ORCHESTRATOR SUCCESS] Post ${post.id} published successfully!`);
      successCount++;
      results.push({ postId: post.id, success: true });

    } catch (error: any) {
      const errMsg = error.message || String(error);
      console.error(`[PUBLISH ORCHESTRATOR POST EXCEPTION] Failed publishing post ${post.id}: ${errMsg}`);

      failedCount++;
      results.push({ postId: post.id, success: false, error: errMsg });

      // 개별 포스트 상태를 'failed'로 변경 및 원인 기입
      try {
        await supabaseAdmin
          .from('marketing_posts')
          .update({
            status: 'failed',
            error_message: `[배포 파이프라인 에러] ${errMsg}`,
          })
          .eq('id', post.id);
      } catch (dbUpdateError: any) {
        console.error(`[CRITICAL] Failed to mark post ${post.id} as failed: ${dbUpdateError.message}`);
      }
    }
  }

  console.log(
    `[PUBLISH ORCHESTRATOR BATCH FINISHED] Total: ${scheduledPosts.length}, Success: ${successCount}, Failed: ${failedCount}`
  );

  return {
    totalCount: scheduledPosts.length,
    successCount,
    failedCount,
    results,
  };
}
export type { Workspace };
export type { MarketingPost };
export type { CardSlide } from '../marketing/types';
export type { ShortScript } from '../marketing/types';
export type { SocialAccount } from '../marketing/types';
