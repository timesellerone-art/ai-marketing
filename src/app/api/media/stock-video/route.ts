import { NextRequest, NextResponse } from 'next/server';
import {
  hitLooksUnsafe,
  hookLooksWeak,
  sanitizeStockQuery,
  scoreStockHit,
  stockAllowKeywords,
  stockSearchQueries,
} from '../../../../lib/media/stockVideoFilters';
import { stockHitMeetsAllowlist } from '../../../../lib/media/genreMediaGuard';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const industry = String(body.industry || '').trim();
    const topic = String(body.topic || '').trim();

    const pixabayKey = process.env.PIXABAY_API_KEY;
    if (!pixabayKey) {
      console.warn('[STOCK VIDEO] PIXABAY_API_KEY is not set. Returning empty list.');
      return NextResponse.json({ urls: [] });
    }

    const defaults = stockSearchQueries(industry);
    const allow = stockAllowKeywords(industry);
    const queries = uniqueQueries([
      defaults.primaryQuery,
      defaults.fallbackQuery,
      ...allow.slice(2, 4),
    ]);

    const ranked: Array<{ url: string; tags: string; score: number; vertical: boolean }> = [];
    for (const query of queries) {
      const hits = await searchPixabayVertical(pixabayKey, query, industry);
      ranked.push(...hits);
      if (uniqueRanked(ranked).some((item) => item.score >= 2)) break;
    }

    const unique = uniqueRanked(ranked).filter((item) => item.score >= 2 && !hookLooksWeak(item.tags, industry));
    const urls = unique.map((item) => item.url);

    return NextResponse.json({
      urls,
      primaryUrls: urls,
      primaryQuery: defaults.primaryQuery,
      fallbackQuery: defaults.fallbackQuery,
      topic,
      usedFallback: false,
      source: urls.length > 0 ? 'allowlist' : 'no_photo_template',
    });
  } catch (error: any) {
    console.error('[STOCK VIDEO ERROR]', error?.message || error);
    return NextResponse.json({ urls: [] });
  }
}

async function searchPixabayVertical(
  apiKey: string,
  query: string,
  industry: string
): Promise<Array<{ url: string; tags: string; score: number; vertical: boolean }>> {
  const safeQuery = sanitizeStockQuery(query);
  if (!safeQuery) return [];

  const apiUrl =
    `https://pixabay.com/api/videos/?key=${encodeURIComponent(apiKey)}` +
    `&q=${encodeURIComponent(safeQuery)}` +
    `&orientation=vertical&per_page=12&safesearch=true`;

  const res = await fetch(apiUrl, { cache: 'no-store' });
  if (!res.ok) {
    console.warn('[STOCK VIDEO] Pixabay HTTP', res.status, safeQuery);
    return [];
  }

  const data = await res.json();
  const hits = Array.isArray(data?.hits) ? data.hits : [];
  const ranked: Array<{ url: string; tags: string; score: number; vertical: boolean }> = [];

  for (const hit of hits) {
    const tags = String(hit?.tags || '');
    if (hitLooksUnsafe(tags, safeQuery, industry) || !stockHitMeetsAllowlist(tags, industry)) continue;
    const picked = pickVerticalMp4(hit);
    if (!picked) continue;
    ranked.push({
      url: picked.url,
      tags,
      score: scoreStockHit(tags, industry, true) + (picked.vertical ? 1 : 0),
      vertical: picked.vertical,
    });
  }

  return ranked.sort((a, b) => b.score - a.score);
}

function pickVerticalMp4(hit: any): { url: string; vertical: boolean } | null {
  const candidates = [
    hit?.videos?.large,
    hit?.videos?.medium,
    hit?.videos?.small,
    hit?.videos?.tiny,
  ].filter((v) => v && typeof v.url === 'string' && v.url.startsWith('http'));

  const vertical = candidates.find((v) => Number(v.height) >= Number(v.width));
  const chosen = vertical || candidates[0];
  if (!chosen) return null;
  return {
    url: String(chosen.url),
    vertical: Number(chosen.height) >= Number(chosen.width),
  };
}

function uniqueQueries(queries: string[]): string[] {
  return Array.from(new Set(queries.map((query) => sanitizeStockQuery(query)).filter(Boolean)));
}

function uniqueRanked(
  items: Array<{ url: string; tags: string; score: number; vertical: boolean }>
): Array<{ url: string; tags: string; score: number; vertical: boolean }> {
  const seen = new Set<string>();
  const next: Array<{ url: string; tags: string; score: number; vertical: boolean }> = [];
  for (const item of items.sort((a, b) => b.score - a.score)) {
    if (seen.has(item.url)) continue;
    seen.add(item.url);
    next.push(item);
  }
  return next;
}
