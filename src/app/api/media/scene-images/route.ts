import { NextRequest, NextResponse } from 'next/server';
import { photorealFallbackAt } from '../../../../lib/media/sceneImageFallbacks';

/** 기본 숏폼/카드 경로는 AI 이미지 생성을 호출하지 않고 업종 정적 폴백만 반환합니다. */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const slides = Array.isArray(body.slides) ? body.slides : [];
    const industry = String(body.industry || '');
    const images = slides.map((_: unknown, idx: number) => photorealFallbackAt(industry, idx));
    return NextResponse.json({ images, source: 'static_fallback' });
  } catch (error: any) {
    console.warn('[SCENE IMAGES] Fallback failed:', error?.message || error);
    return NextResponse.json({ images: [] });
  }
}
