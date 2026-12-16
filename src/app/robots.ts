import { MetadataRoute } from 'next';

/**
 * Next.js App Router 동적 robots.txt 빌더
 * 
 * 검색엔진 크롤러가 전체 가이드 페이지를 완벽하게 크롤링할 수 있도록 경로 권한을 지시하며,
 * 동적으로 수집될 sitemap.xml의 물리 주소를 선언합니다.
 */
export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://ai-marketing.vercel.app';

  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/admin/'], // 크롤링 배제 경로 지정
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
