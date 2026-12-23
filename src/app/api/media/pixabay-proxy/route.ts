import { NextRequest, NextResponse } from 'next/server';
import { isPixabayImageUrl } from '../../../../lib/media/pixabayImages';

export async function GET(req: NextRequest) {
  const rawUrl = req.nextUrl.searchParams.get('url') || '';
  if (!isPixabayImageUrl(rawUrl)) {
    return NextResponse.json({ error: 'Invalid Pixabay image URL' }, { status: 400 });
  }

  try {
    const upstream = await fetch(rawUrl, { cache: 'force-cache' });
    if (!upstream.ok) {
      return NextResponse.json({ error: 'Pixabay image fetch failed' }, { status: 502 });
    }

    const contentType = upstream.headers.get('content-type') || 'image/jpeg';
    const buffer = await upstream.arrayBuffer();
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch (error: any) {
    console.warn('[PIXABAY PROXY]', error?.message || error);
    return NextResponse.json({ error: 'Pixabay image proxy failed' }, { status: 502 });
  }
}
