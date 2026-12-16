import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/supabase/admin';

/**
 * CTA 링크 성과 트래킹 API (GET /api/track/click)
 * 
 * 1. 쿼리 스트링에서 post_id 및 target_url을 파싱합니다.
 * 2. Supabase DB에서 해당 포스트의 cta_click_count를 1 증가시킵니다.
 * 3. 완료 후 안전하게 target_url 로 리다이렉트합니다.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const postId = searchParams.get('post_id');
  const targetUrl = searchParams.get('target_url') || 'https://ai-marketing.vercel.app';

  if (!postId) {
    console.warn('[TRACKING API] No post_id provided in click tracking request. Redirecting directly to target_url.');
    return NextResponse.redirect(new URL(targetUrl, request.url));
  }

  try {
    console.log(`[TRACKING API] Incrementing cta_click_count for post ${postId}...`);

    // 1. 현재 cta_click_count 값 조회
    const { data: post, error: fetchError } = await supabaseAdmin
      .from('marketing_posts')
      .select('cta_click_count')
      .eq('id', postId)
      .single();

    if (fetchError || !post) {
      console.error(`[TRACKING API ERROR] Failed to fetch post ${postId}: ${fetchError?.message}`);
    } else {
      const currentCount = post.cta_click_count || 0;

      // 2. cta_click_count 1 증가 시켜 업데이트 (RLS 우회 admin 클라이언트 사용)
      const { error: updateError } = await supabaseAdmin
        .from('marketing_posts')
        .update({ cta_click_count: currentCount + 1 })
        .eq('id', postId);

      if (updateError) {
        console.error(`[TRACKING API ERROR] Failed to update click count for post ${postId}: ${updateError.message}`);
      } else {
        console.log(`[TRACKING API SUCCESS] Post ${postId} cta_click_count incremented to ${currentCount + 1}`);
      }
    }
  } catch (err) {
    console.error('[TRACKING API EXCEPTION] Exception occurred during tracking increment:', err);
  }

  // 3. 최종적으로 가고자 했던 target_url 로 307 임시 리다이렉트 처리 (SEO 및 추적 목적)
  return NextResponse.redirect(new URL(targetUrl, request.url));
}
