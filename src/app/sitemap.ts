import { MetadataRoute } from 'next';

/**
 * Next.js App Router 동적 sitemap.xml 빌더 (보안 및 빌드 타임 안전 쉴드 완비)
 * 
 * - 빌드 환경 방어: NEXT_PUBLIC_SUPABASE_URL이 유효한 http(s) 형식이 아닐 시 컴파일러 에러 유발 없이 []를 무소음 반환합니다.
 * - 동적 임포트 적용: Supabase Admin 모듈을 런타임에 동적으로 임포트하여, 환경변수가 갖춰지지 않은 CI/CD 빌드 타임에서 top-level throw를 사전 차단합니다.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://ai-marketing.vercel.app';
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  // 1. NEXT_PUBLIC_SUPABASE_URL 유효성 검사 (http 또는 https 형식 준수 여부)
  const isValidUrl = (url: string | undefined): boolean => {
    if (!url) return false;
    try {
      const parsed = new URL(url);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  };

  if (!isValidUrl(supabaseUrl)) {
    console.warn('[SITEMAP SHIELD] NEXT_PUBLIC_SUPABASE_URL is invalid or empty. Returning empty sitemap to prevent build failures.');
    return [];
  }

  try {
    // 2. 동적 임포트로 Supabase Admin 로드 (환경변수가 누락되어 있을 시의 import-time 에러 유발 전면 회피)
    const { supabaseAdmin } = await import('../lib/supabase/admin');

    // 1) 모든 워크스페이스 조회
    const { data: workspaces, error: workspaceError } = await supabaseAdmin
      .from('workspaces')
      .select('id, slug');

    if (workspaceError || !workspaces) {
      console.error(`[SITEMAP GENERATOR ERROR] Failed to fetch workspaces: ${workspaceError?.message}`);
      return [];
    }

    // 워크스페이스 ID -> 슬러그 매핑 맵 빌드
    const workspaceMap = new Map<string, string>();
    workspaces.forEach((w) => {
      workspaceMap.set(w.id, w.slug);
    });

    // 2) published 상태의 가이드 글 조회
    const { data: posts, error: postsError } = await supabaseAdmin
      .from('marketing_posts')
      .select('workspace_id, slug, created_at')
      .eq('status', 'published');

    if (postsError || !posts) {
      console.error(`[SITEMAP GENERATOR ERROR] Failed to fetch posts: ${postsError?.message}`);
      return [];
    }

    const sitemapEntries: MetadataRoute.Sitemap = [];

    // 2.1 각 워크스페이스의 전체 가이드 목록 페이지 등록
    workspaces.forEach((w) => {
      sitemapEntries.push({
        url: `${baseUrl}/guide/${w.slug}`,
        lastModified: new Date(),
        changeFrequency: 'daily',
        priority: 0.9,
      });
    });

    // 2.2 각 published 가이드 포스트의 상세 SEO 페이지 등록
    posts.forEach((post) => {
      const workspaceSlug = workspaceMap.get(post.workspace_id);
      if (workspaceSlug) {
        sitemapEntries.push({
          url: `${baseUrl}/guide/${workspaceSlug}/${post.slug}`,
          lastModified: new Date(post.created_at),
          changeFrequency: 'weekly',
          priority: 0.8,
        });
      }
    });

    return sitemapEntries;
  } catch (error) {
    console.error('[SITEMAP GENERATOR EXCEPTION] Failed to generate dynamic sitemap:', error);
    return [];
  }
}
