import { NextRequest, NextResponse } from 'next/server';
import { generatePhotorealDataUrls } from '../../../../lib/media/magazineBackgrounds';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const slides = Array.isArray(body.slides) ? body.slides : [];
    if (slides.length === 0) {
      return NextResponse.json({ images: [] });
    }

    const images = await generatePhotorealDataUrls({
      slides,
      brandName: String(body.brandName || ''),
      industry: String(body.industry || ''),
      valueProposition: String(body.valueProposition || ''),
      topic: String(body.topic || ''),
    });

    return NextResponse.json({ images });
  } catch (error: any) {
    console.warn('[SCENE IMAGES] Failed, empty fallback:', error?.message || error);
    return NextResponse.json({ images: [] });
  }
}
