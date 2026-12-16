import { supabaseAdmin } from '../supabase/admin';

/**
 * Instagram Graph API 퍼블리셔
 * 
 * 1. workspaces와 연계된 'instagram' 소셜 계정 토큰을 조회합니다.
 * 2. card_image_urls 배열(4~5장)을 Instagram Carousel 컨테이너로 순차 등록하고 최종 발행합니다.
 * 3. short_video_url이 함께 전달된 경우, Instagram Reels 컨테이너를 생성하여 추가 게시합니다.
 */
export async function publishToInstagram(params: {
  workspaceId: string;
  cardImageUrls: string[];
  caption: string;
  shortVideoUrl?: string;
}): Promise<{ carouselUrl?: string; reelsUrl?: string }> {
  const { workspaceId, cardImageUrls, caption, shortVideoUrl } = params;

  // 1. 소셜 계정 조회
  const { data: socialAccount, error } = await supabaseAdmin
    .from('social_accounts')
    .select('*')
    .eq('workspace_id', workspaceId)
    .eq('platform', 'instagram')
    .eq('is_connected', true)
    .maybeSingle();

  if (error || !socialAccount) {
    console.warn(`[INSTAGRAM PUBLISHER] No connected Instagram account found for workspace ${workspaceId}. Skipping Instagram.`);
    return {};
  }

  const { access_token, platform_user_id } = socialAccount;

  // Mock / 개발 환경 가드
  if (access_token.startsWith('mock_')) {
    console.log(`[INSTAGRAM PUBLISHER] Mock publication triggered for Instagram (Slides: ${cardImageUrls.length}).`);
    const results: { carouselUrl?: string; reelsUrl?: string } = {
      carouselUrl: `https://instagram.com/p/mock_carousel_id`,
    };
    if (shortVideoUrl) {
      results.reelsUrl = `https://instagram.com/reel/mock_reels_id`;
    }
    return results;
  }

  const results: { carouselUrl?: string; reelsUrl?: string } = {};

  try {
    // 2. 카드뉴스 캐러셀(Carousel) 발행
    if (cardImageUrls && cardImageUrls.length > 0) {
      console.log(`[INSTAGRAM] Creating carousel container items for post...`);
      
      const itemIds: string[] = [];

      // 2.1 각 슬라이드를 컨테이너 아이템으로 등록
      for (let i = 0; i < cardImageUrls.length; i++) {
        const itemRes = await fetch(`https://graph.facebook.com/v18.0/${platform_user_id}/media`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            image_url: cardImageUrls[i],
            is_carousel_item: true,
            access_token,
          }),
        });

        if (!itemRes.ok) {
          throw new Error(`Instagram carousel item ${i + 1} creation failed: ${await itemRes.text()}`);
        }

        const { id } = await itemRes.json();
        itemIds.push(id);
      }

      // 2.2 메인 캐러셀 컨테이너 생성
      const carouselRes = await fetch(`https://graph.facebook.com/v18.0/${platform_user_id}/media`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          media_type: 'CAROUSEL',
          caption,
          children: itemIds, // 슬라이드 ID 배열 전달
          access_token,
        }),
      });

      if (!carouselRes.ok) {
        throw new Error(`Instagram carousel main container creation failed: ${await carouselRes.text()}`);
      }

      const { id: carouselContainerId } = await carouselRes.json();

      // 2.3 캐러셀 컨테이너 퍼블리시
      const publishCarouselRes = await fetch(`https://graph.facebook.com/v18.0/${platform_user_id}/media_publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          creation_id: carouselContainerId,
          access_token,
        }),
      });

      if (!publishCarouselRes.ok) {
        throw new Error(`Instagram carousel publish failed: ${await publishCarouselRes.text()}`);
      }

      const { id: carouselPostId } = await publishCarouselRes.json();
      results.carouselUrl = `https://www.instagram.com/p/${carouselPostId}`;
      console.log(`[INSTAGRAM SUCCESS] Carousel published: ${results.carouselUrl}`);
    }

    // 3. 숏폼 비디오 릴스(Reels) 발행
    if (shortVideoUrl) {
      console.log(`[INSTAGRAM] Dispatching Reels container creation for video: ${shortVideoUrl}...`);

      const reelsRes = await fetch(`https://graph.facebook.com/v18.0/${platform_user_id}/media`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          media_type: 'REELS',
          video_url: shortVideoUrl,
          caption,
          access_token,
        }),
      });

      if (!reelsRes.ok) {
        throw new Error(`Instagram Reels container creation failed: ${await reelsRes.text()}`);
      }

      const { id: reelsContainerId } = await reelsRes.json();

      // Reels 비디오 업로드 및 트랜스코딩 처리를 위한 최소 대기시간 및 동기 체크 필요
      // 실제 프로덕션 수준에서는 백엔드에서 비동기 처리하지만, 여기서는 짧은 시간 후 발행하거나 발행을 대기합니다.
      // (Meta API의 경우 처리가 덜 끝났으면 publish 호출이 실패하므로, 처리를 대기한 후 발행합니다.)
      let processed = false;
      let checkAttempts = 0;

      while (!processed && checkAttempts < 10) {
        // 3초 대기
        await new Promise((resolve) => setTimeout(resolve, 3000));
        
        const statusRes = await fetch(
          `https://graph.facebook.com/v18.0/${reelsContainerId}?fields=status_code&access_token=${access_token}`
        );

        if (statusRes.ok) {
          const { status_code } = await statusRes.json();
          if (status_code === 'FINISHED') {
            processed = true;
          } else if (status_code === 'ERROR') {
            throw new Error('Meta processing of Reels video encountered an error.');
          }
        }
        checkAttempts++;
      }

      // 최종 릴스 게시
      const publishReelsRes = await fetch(`https://graph.facebook.com/v18.0/${platform_user_id}/media_publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          creation_id: reelsContainerId,
          access_token,
        }),
      });

      if (!publishReelsRes.ok) {
        throw new Error(`Instagram Reels publish failed: ${await publishReelsRes.text()}`);
      }

      const { id: reelsPostId } = await publishReelsRes.json();
      results.reelsUrl = `https://www.instagram.com/reel/${reelsPostId}`;
      console.log(`[INSTAGRAM SUCCESS] Reels published: ${results.reelsUrl}`);
    }

    return results;
  } catch (error: any) {
    console.error(`[INSTAGRAM PUBLISHER EXCEPTION] ${error.message || error}`);
    throw error;
  }
}
