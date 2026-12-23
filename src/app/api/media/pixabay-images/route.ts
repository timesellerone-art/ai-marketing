import { NextRequest, NextResponse } from 'next/server';
import { searchPixabaySceneImages } from '../../../../lib/media/pixabayImages';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const industry = String(body.industry || '').trim();
    const queries = Array.isArray(body.queries)
      ? body.queries.map((query: unknown) => String(query || ''))
      : [];

    const pixabayKey = process.env.PIXABAY_API_KEY;
    if (!pixabayKey) {
      console.warn('[PIXABAY IMAGES] PIXABAY_API_KEY is not set. Returning empty list.');
      return NextResponse.json({ urls: queries.map(() => '') });
    }

    const urls = await searchPixabaySceneImages({
      apiKey: pixabayKey,
      queries: queries.length ? queries : [''],
      industry,
    });

    return NextResponse.json({ urls });
  } catch (error: any) {
    console.error('[PIXABAY IMAGES ERROR]', error?.message || error);
    return NextResponse.json({ urls: [] });
  }
}
