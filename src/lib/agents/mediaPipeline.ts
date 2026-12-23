import { supabaseAdmin } from '../supabase/admin';
import { generateCardNewsImages } from '../media/cardGenerator';
import { uploadCardNewsImages } from '../media/storageUploader';
import { requestShortVideoGeneration } from '../media/shortVideoWorker';
import { attachAiMagazineBackgrounds } from '../media/magazineBackgrounds';
import { alignCoverCopyToBackground } from '../media/coverCopyAlign';
import { inspectBackgroundVisual } from '../media/photoVision';
import { isUserUploadedImageUrl, photorealFallbackAt, photorealFallbackPool } from '../media/sceneImageFallbacks';
import { dropDefaultExcludedSlides } from '../media/cardDisplay';
import type { CardSlide, CardVisualStyle, MarketingPost, ShortScript } from '../marketing/types';

/**
 * 미디어 생성 파이프라인 에이전트 4 (Media Pipeline)
 * 
 * 1. DB에서 status='drafted' 상태인 마케팅 원고 레코드들을 일괄 조회합니다.
 * 2. 각 원고 레코드마다:
 *    - 워크스페이스 명세(브랜드명, 요금제)를 바탕으로 1080x1350 카드뉴스 이미지들을 일체 렌더링합니다.
 *    - 생성된 이미지 파일들을 Supabase Storage에 업로드하고 Public URL 배열(card_image_urls)을 획득합니다.
 *    - 워크스페이스 요금제(plan_tier)가 'pro'인 경우, 비동기 숏폼 동영상 합성 워커(webhook)를 호출합니다.
 *    - 무작위 지연(현재 시각 + 5분~25분 사이 랜덤)을 계산해 예약 배포 시각(scheduled_at)을 설정합니다.
 *    - 원고 상태를 'scheduled'로 최종 승급 업데이트합니다.
 *    - 진행 과정 중 예외나 에러가 발생한 단일 포스트는 status='failed'로 변경 후 error_message를 기록하여 개별 격리합니다.
 */
export async function runMediaPipeline(): Promise<{
  totalCount: number;
  successCount: number;
  failedCount: number;
  results: Array<{ postId: string; success: boolean; error?: string }>;
}> {
  // 1. drafted 상태의 마케팅 포스트 전체 조회
  const { data: draftedPosts, error: fetchError } = await supabaseAdmin
    .from('marketing_posts')
    .select('*')
    .eq('status', 'drafted');

  if (fetchError) {
    throw new Error(`[MEDIA PIPELINE ERROR] Failed to fetch drafted posts: ${fetchError.message}`);
  }

  const results: Array<{ postId: string; success: boolean; error?: string }> = [];
  let successCount = 0;
  let failedCount = 0;

  if (!draftedPosts || draftedPosts.length === 0) {
    console.log('[MEDIA PIPELINE] No drafted posts found to process.');
    return { totalCount: 0, successCount: 0, failedCount: 0, results };
  }

  console.log(`[MEDIA PIPELINE] Found ${draftedPosts.length} drafted posts. Initiating media creation batch...`);

  // 2. 각 포스트에 대해 미디어 생성 순차 처리 (개별 에러 격리)
  for (const post of draftedPosts as MarketingPost[]) {
    try {
      console.log(`[MEDIA PIPELINE] Processing post ID: ${post.id} ("${post.topic}")...`);

      // 워크스페이스 정보 로드
      const { data: workspace, error: workspaceError } = await supabaseAdmin
        .from('workspaces')
        .select('name, industry, value_proposition, plan_tier, card_theme, target_url')
        .eq('id', post.workspace_id)
        .single();

      if (workspaceError || !workspace) {
        throw new Error(`Failed to load workspace info: ${workspaceError?.message || 'Not found'}`);
      }

      // 카드뉴스 슬라이드 데이터 확인
      const rawSlides = post.card_slides;
      if (!rawSlides || rawSlides.length === 0) {
        throw new Error('No card slides content found in post record.');
      }

      const prepared = await prepareSlidesForVisualStyle(post, workspace, 'simple');
      const slides = prepared;

      // 2.1 카드뉴스 이미지 합성 수행
      console.log(`[MEDIA PIPELINE] Generating card news images for post ${post.id} with theme: ${workspace.card_theme || 'modern_dark'}...`);
      const imageBuffers = await generateCardNewsImages(
        slides,
        workspace.name,
        post.topic,
        workspace.card_theme || 'modern_dark',
        workspace.industry,
        workspace.value_proposition
      );

      // 2.2 생성된 이미지를 Supabase Storage에 업로드
      console.log(`[MEDIA PIPELINE] Uploading ${imageBuffers.length} card images to Storage...`);
      const cardImageUrls = await uploadCardNewsImages(post.workspace_id, post.id, imageBuffers);

      // 2.3 Pro 요금제이고 숏폼 나레이션 대본이 있는 경우, 숏폼 비디오 합성 웹훅 트리거
      if (workspace.plan_tier === 'pro' && post.short_script) {
        console.log(`[MEDIA PIPELINE] Workspace is on Pro plan. Dispatching video worker for post ${post.id}...`);
        await requestShortVideoGeneration({
          workspaceId: post.workspace_id,
          postId: post.id,
          cardImageUrls,
          shortScript: post.short_script,
        });
      } else {
        console.log(`[MEDIA PIPELINE] Skipping short video step for post ${post.id} (Plan: ${workspace.plan_tier}).`);
      }

      // 2.4 무작위 지연 예약 시각 계산 (현재 시각 + 5분 ~ 25분)
      const randomMinutes = 5 + Math.floor(Math.random() * 21); // 5 to 25 mins
      const scheduledTime = new Date(Date.now() + randomMinutes * 60 * 1000);
      const scheduledAtIso = scheduledTime.toISOString();

      // 2.5 DB 업데이트 (status -> 'scheduled', 예약시각 및 이미지 리스트 등록)
      const { error: updateError } = await supabaseAdmin
        .from('marketing_posts')
        .update({
          status: 'scheduled',
          card_slides: slides,
          card_image_urls: cardImageUrls,
          scheduled_at: scheduledAtIso,
          error_message: null, // 이전 에러 초기화
        })
        .eq('id', post.id);

      if (updateError) {
        throw new Error(`Failed to update post state to scheduled: ${updateError.message}`);
      }

      console.log(
        `[MEDIA PIPELINE SUCCESS] Post ${post.id} scheduled successfully for ${scheduledAtIso} (+${randomMinutes} mins).`
      );
      successCount++;
      results.push({ postId: post.id, success: true });

    } catch (error: any) {
      const errMsg = error.message || String(error);
      console.error(`[MEDIA PIPELINE POST EXCEPTION] Failed processing post ${post.id}: ${errMsg}`);

      failedCount++;
      results.push({ postId: post.id, success: false, error: errMsg });

      // 개별 포스트에 오류 상태 마크다운 저장
      try {
        await supabaseAdmin
          .from('marketing_posts')
          .update({
            status: 'failed',
            error_message: `[미디어 합성 파이프라인 에러] ${errMsg}`,
          })
          .eq('id', post.id);
      } catch (dbUpdateError: any) {
        console.error(`[CRITICAL] Failed to mark post ${post.id} as failed: ${dbUpdateError.message}`);
      }
    }
  }

  console.log(
    `[MEDIA PIPELINE BATCH FINISHED] Processed: ${draftedPosts.length}, Success: ${successCount}, Failed: ${failedCount}`
  );

  return {
    totalCount: draftedPosts.length,
    successCount,
    failedCount,
    results,
  };
}

/**
 * 단일 마케팅 포스트에 대한 미디어 생성 파이프라인 (Single Post Media Pipeline)
 * 1. 지정된 postId의 마케팅 원고 레코드를 DB에서 조회합니다.
 * 2. 워크스페이스 명세(브랜드명, 요금제)를 바탕으로 1080x1350 카드뉴스 이미지들을 일체 렌더링합니다.
 * 3. 생성된 이미지 파일들을 Supabase Storage에 업로드하고 Public URL 배열(card_image_urls)을 획득합니다.
 * 4. 워크스페이스 요금제(plan_tier)가 'pro'인 경우, 비동기 숏폼 동영상 합성 워커(webhook)를 호출합니다.
 * 5. 무작위 지연(현재 시각 + 5분~25분 사이 랜덤)을 계산해 예약 배포 시각(scheduled_at)을 설정합니다.
 * 6. 원고 상태를 'scheduled'로 최종 승급 업데이트합니다.
 * 7. 예외나 에러가 발생한 경우 status='failed'로 변경 후 error_message를 기록하고 예외를 다시 throw합니다.
 */
export async function runMediaPipelineForPost(
  postId: string,
  visualStyle: CardVisualStyle = 'simple',
  options?: { allowPaidAi?: boolean }
): Promise<{
  success: boolean;
  cardImageUrls: string[];
}> {
  console.log(`[SINGLE MEDIA PIPELINE] Starting for post ID: ${postId}`);
  
  // 1. 포스트 조회
  const { data: post, error: fetchError } = await supabaseAdmin
    .from('marketing_posts')
    .select('*')
    .eq('id', postId)
    .single();

  if (fetchError || !post) {
    throw new Error(`[SINGLE MEDIA PIPELINE ERROR] Failed to fetch post with ID ${postId}: ${fetchError?.message || 'Not found'}`);
  }

  try {
    // 워크스페이스 정보 로드
    const { data: workspace, error: workspaceError } = await supabaseAdmin
      .from('workspaces')
      .select('name, industry, value_proposition, plan_tier, card_theme, target_url')
      .eq('id', post.workspace_id)
      .single();

    if (workspaceError || !workspace) {
      throw new Error(`Failed to load workspace info: ${workspaceError?.message || 'Not found'}`);
    }

    // 카드뉴스 슬라이드 데이터 확인
    const rawSlides = post.card_slides;
    if (!rawSlides || rawSlides.length === 0) {
      throw new Error('No card slides content found in post record.');
    }

    const paidAi = options?.allowPaidAi === true && visualStyle === 'ai_magazine';
    const preparedSlides = await prepareSlidesForVisualStyle(
      post,
      workspace,
      paidAi ? 'ai_magazine' : visualStyle === 'user_photo' ? 'user_photo' : 'simple',
      paidAi
    );
    const aligned = await alignPreparedMedia(preparedSlides, post.short_script, {
      topic: post.topic,
      industry: workspace.industry || '',
      brandName: workspace.name,
    });
    const slides = dropDefaultExcludedSlides(aligned.slides);
    const shortScript = aligned.shortScript || post.short_script;

    // 카드뉴스 이미지 합성 수행
    console.log(`[SINGLE MEDIA PIPELINE] Generating card news images for post ${post.id} with theme: ${workspace.card_theme || 'modern_dark'}...`);
    const imageBuffers = await generateCardNewsImages(
      slides,
      workspace.name,
      post.topic,
      workspace.card_theme || 'modern_dark',
      workspace.industry,
      workspace.value_proposition
    );

    // 생성된 이미지를 Supabase Storage에 업로드
    console.log(`[SINGLE MEDIA PIPELINE] Uploading ${imageBuffers.length} card images to Storage...`);
    const cardImageUrls = await uploadCardNewsImages(post.workspace_id, post.id, imageBuffers);

    // Pro 요금제이고 숏폼 나레이션 대본이 있는 경우, 숏폼 비디오 합성 웹훅 트리거
    if (workspace.plan_tier === 'pro' && shortScript) {
      console.log(`[SINGLE MEDIA PIPELINE] Workspace is on Pro plan. Dispatching video worker for post ${post.id}...`);
      await requestShortVideoGeneration({
        workspaceId: post.workspace_id,
        postId: post.id,
        cardImageUrls,
        shortScript,
      });
    }

    // 무작위 지연 예약 시각 계산 (현재 시각 + 5분 ~ 25분)
    const randomMinutes = 5 + Math.floor(Math.random() * 21); // 5 to 25 mins
    const scheduledTime = new Date(Date.now() + randomMinutes * 60 * 1000);
    const scheduledAtIso = scheduledTime.toISOString();

    // DB 업데이트 (status -> 'scheduled', 예약시각 및 이미지 리스트 등록)
    const { error: updateError } = await supabaseAdmin
      .from('marketing_posts')
      .update({
        status: 'scheduled',
        card_slides: slides,
        short_script: shortScript,
        card_image_urls: cardImageUrls,
        scheduled_at: scheduledAtIso,
        error_message: null, // 이전 에러 초기화
      })
      .eq('id', post.id);

    if (updateError) {
      throw new Error(`Failed to update post state to scheduled: ${updateError.message}`);
    }

    console.log(`[SINGLE MEDIA PIPELINE SUCCESS] Post ${post.id} scheduled successfully for ${scheduledAtIso}.`);
    return { success: true, cardImageUrls };

  } catch (error: any) {
    const errMsg = error.message || String(error);
    console.error(`[SINGLE MEDIA PIPELINE EXCEPTION] Failed processing post ${post.id}: ${errMsg}`);

    // 개별 포스트에 오류 상태 마크다운 저장
    try {
      await supabaseAdmin
        .from('marketing_posts')
        .update({
          status: 'failed',
          error_message: `[미디어 합성 파이프라인 에러] ${errMsg}`,
        })
        .eq('id', post.id);
    } catch (dbUpdateError: any) {
      console.error(`[CRITICAL] Failed to mark post ${post.id} as failed: ${dbUpdateError.message}`);
    }

    throw error;
  }
}

async function prepareSlidesForVisualStyle(
  post: MarketingPost,
  workspace: { name: string; industry?: string; value_proposition?: string },
  visualStyle: CardVisualStyle,
  allowPaidAi = false
) {
  const slides = dropDefaultExcludedSlides([...(post.card_slides || [])]);

  const hasUserPhotos = slides.some(
    (slide) => isUserUploadedImageUrl(slide.imageUrl) || isUserUploadedImageUrl(slide.backgroundImageUrl)
  );

  if (visualStyle === 'user_photo' || hasUserPhotos) {
    const nextSlides: CardSlide[] = [];
    for (let idx = 0; idx < slides.length; idx++) {
      const slide = slides[idx];
      const userUrl = [slide.imageUrl, slide.backgroundImageUrl].find((url) => isUserUploadedImageUrl(url));
      const resolved = userUrl || photorealFallbackAt(workspace.industry, idx);
      nextSlides.push({
        ...slide,
        imageUrl: resolved,
        backgroundImageUrl: resolved,
      });
    }
    return nextSlides;
  }

  if (allowPaidAi && visualStyle === 'ai_magazine') {
    try {
      const generated = await attachAiMagazineBackgrounds({
        workspaceId: post.workspace_id,
        postId: post.id,
        slides,
        brandName: workspace.name,
        industry: workspace.industry || '',
        valueProposition: workspace.value_proposition || '',
        topic: post.topic,
      });
      return generated.map((slide, idx) => {
        const visual = (slide.backgroundImageUrl || slide.imageUrl || '').trim() || photorealFallbackAt(workspace.industry, idx);
        return { ...slide, imageUrl: visual, backgroundImageUrl: visual };
      });
    } catch (err: any) {
      console.warn('[MEDIA PIPELINE] Paid AI backgrounds failed, using static fallbacks:', err?.message || err);
    }
  }

  return slides.map((slide, idx) => {
    const visual = photorealFallbackAt(workspace.industry, idx);
    return {
      ...slide,
      imageUrl: visual,
      backgroundImageUrl: visual,
    };
  });
}

async function alignPreparedMedia(
  slides: CardSlide[],
  shortScript: ShortScript | null | undefined,
  ctx: { topic: string; industry: string; brandName: string }
): Promise<{ slides: CardSlide[]; shortScript?: ShortScript | null }> {
  const screened = await screenGeneratedBackgrounds(slides, ctx.industry);
  return alignCoverCopyToBackground({
    slides: screened,
    shortScript,
    topic: ctx.topic,
    industry: ctx.industry,
    brandName: ctx.brandName,
  });
}

async function screenGeneratedBackgrounds(slides: CardSlide[], industry?: string | null): Promise<CardSlide[]> {
  const nextSlides: CardSlide[] = [];
  for (let idx = 0; idx < slides.length; idx++) {
    const slide = slides[idx];
    const bg = (slide.backgroundImageUrl || '').trim();
    if (!bg || isUserUploadedImageUrl(bg) || isUserUploadedImageUrl(slide.imageUrl)) {
      nextSlides.push(slide);
      continue;
    }
    const inspection = await inspectBackgroundVisual({ url: bg });
    const stockFallback = /images\.unsplash\.com/i.test(bg);
    const collision = inspection.prominentSignage || (!stockFallback && inspection.readableText);
    if (collision) {
      const fallback = await pickSignageSafeFallback(industry, idx);
      console.warn(`[MEDIA PIPELINE] Slide ${idx + 1} background had signage/text, replaced with close-up fallback.`);
      nextSlides.push({ ...slide, backgroundImageUrl: fallback, imageUrl: slide.imageUrl && isUserUploadedImageUrl(slide.imageUrl) ? slide.imageUrl : fallback });
      continue;
    }
    nextSlides.push(slide);
  }
  return nextSlides;
}

async function pickSignageSafeFallback(industry: string | null | undefined, sceneIndex: number): Promise<string> {
  const pool = photorealFallbackPool(industry);
  for (let offset = 0; offset < pool.length; offset++) {
    const candidate = pool[(sceneIndex + offset) % pool.length];
    const inspection = await inspectBackgroundVisual({ url: candidate });
    if (!inspection.prominentSignage) {
      return candidate;
    }
  }
  return photorealFallbackAt(industry, sceneIndex);
}
