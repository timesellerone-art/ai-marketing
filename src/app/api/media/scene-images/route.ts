import { NextRequest, NextResponse } from 'next/server';
import { pickAllowlistPhoto, resolveBlogCoverPhoto } from '../../../../lib/media/genreMediaGuard';

/** 숏폼 장면 이미지는 업로드 다음 장르 Allowlist만 반환하고, 없으면 빈 값으로 no_photo_template에 맡깁니다. */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const slides = Array.isArray(body.slides) ? body.slides : [];
    const industry = String(body.industry || '');
    const used: string[] = [];
    const images = slides.map((slide: { imageUrl?: string; backgroundImageUrl?: string }, idx: number) => {
      const candidate = slide?.backgroundImageUrl || slide?.imageUrl || '';
      if (idx === 0) {
        const cover = resolveBlogCoverPhoto({ industry, uploadedUrl: candidate, candidateUrl: candidate });
        if (cover.url) used.push(cover.url);
        return cover.url;
      }
      const picked = pickAllowlistPhoto(industry, idx, used);
      if (picked) used.push(picked);
      return picked;
    });
    const source = images.some(Boolean) ? 'allowlist' : 'no_photo_template';
    return NextResponse.json({ images, source });
  } catch (error: any) {
    console.warn('[SCENE IMAGES] Allowlist fallback skipped:', error?.message || error);
    return NextResponse.json({ images: [], source: 'no_photo_template' });
  }
}
