import { NextRequest, NextResponse } from 'next/server';
import { isUserUploadedImageUrl } from '../../../../lib/media/genreMediaGuard';

/** 숏폼 장면 이미지는 업로드 사진만 반환하고, 없으면 빈 값으로 에디토리얼 정지 슬라이드에 맡깁니다. */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const slides = Array.isArray(body.slides) ? body.slides : [];
    const used: string[] = [];
    const images = slides.map((slide: { imageUrl?: string; backgroundImageUrl?: string }) => {
      const candidate = [slide?.backgroundImageUrl, slide?.imageUrl].find((url) => isUserUploadedImageUrl(url)) || '';
      if (candidate && !used.includes(candidate)) {
        used.push(candidate);
        return candidate;
      }
      return '';
    });
    const source = images.some(Boolean) ? 'user_photo' : 'no_photo_template';
    return NextResponse.json({ images, source });
  } catch (error: any) {
    console.warn('[SCENE IMAGES] Upload-only scene lookup skipped:', error?.message || error);
    return NextResponse.json({ images: [], source: 'no_photo_template' });
  }
}
