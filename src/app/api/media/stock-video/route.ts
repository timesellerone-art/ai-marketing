import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const industry = String(body.industry || '').trim();
    const topic = String(body.topic || '').trim();
    const brandName = String(body.brandName || '').trim();

    const pixabayKey = process.env.PIXABAY_API_KEY;
    if (!pixabayKey) {
      console.warn('[STOCK VIDEO] PIXABAY_API_KEY is not set. Returning empty list.');
      return NextResponse.json({ urls: [] });
    }

    const { primaryQuery, fallbackQuery } = await buildKoreanizedQueries({
      industry,
      topic,
      brandName,
    });

    const primaryUrls = await searchPixabayVertical(pixabayKey, primaryQuery);
    let urls = [...primaryUrls];
    let usedFallback = false;

    // 한국·동아시아 클립이 전혀 없을 때만 공간·손 폴백 (서양인 인물 클립과 섞지 않음)
    if (urls.length === 0) {
      const fallbackUrls = await searchPixabayVertical(pixabayKey, fallbackQuery);
      urls = uniqueUrls(fallbackUrls);
      usedFallback = true;
    }

    return NextResponse.json({
      urls,
      primaryUrls,
      primaryQuery,
      fallbackQuery,
      usedFallback,
    });
  } catch (error: any) {
    console.error('[STOCK VIDEO ERROR]', error?.message || error);
    return NextResponse.json({ urls: [] });
  }
}

async function buildKoreanizedQueries(ctx: {
  industry: string;
  topic: string;
  brandName: string;
}): Promise<{ primaryQuery: string; fallbackQuery: string }> {
  const defaults = {
    primaryQuery: 'Korean business',
    fallbackQuery: 'modern apartment living room',
  };

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return defaults;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: `Create two English Pixabay VIDEO search queries for a Korean local-business short-form.
Brand: ${ctx.brandName || 'local Korean business'}
Industry: ${ctx.industry}
Topic: ${ctx.topic}

Return ONLY JSON:
{"primaryQuery":"...","fallbackQuery":"..."}

Rules:
- Each value is 2~5 English words, no quotes inside values.
- primaryQuery MUST emphasize Korean or East Asian people, or Korean places/backgrounds.
  Examples: "Korean business", "Asian couple apartment", "Seoul city", "Asian cafe"
- fallbackQuery MUST be ethnicity-neutral spaces, objects, or hands matching the industry.
  Examples: "modern apartment living room", "signing document pen", "modern office desk", "coffee pouring"
- No extra keys, no markdown.`,
      config: { temperature: 0.2, maxOutputTokens: 120 },
    });

    const text = (response.text || '').trim();
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return defaults;
    const parsed = JSON.parse(jsonMatch[0]);
    const primaryQuery = sanitizeQuery(parsed?.primaryQuery) || defaults.primaryQuery;
    const fallbackQuery = sanitizeQuery(parsed?.fallbackQuery) || defaults.fallbackQuery;
    return { primaryQuery, fallbackQuery };
  } catch {
    return defaults;
  }
}

function sanitizeQuery(value: unknown): string {
  return String(value || '')
    .replace(/["'\n]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

async function searchPixabayVertical(apiKey: string, query: string): Promise<string[]> {
  if (!query) return [];
  const apiUrl =
    `https://pixabay.com/api/videos/?key=${encodeURIComponent(apiKey)}` +
    `&q=${encodeURIComponent(query)}` +
    `&orientation=vertical&per_page=8&safesearch=true`;

  const res = await fetch(apiUrl, { cache: 'no-store' });
  if (!res.ok) {
    console.warn('[STOCK VIDEO] Pixabay HTTP', res.status, query);
    return [];
  }

  const data = await res.json();
  const hits = Array.isArray(data?.hits) ? data.hits : [];
  const vertical: string[] = [];
  const other: string[] = [];

  for (const hit of hits) {
    const picked = pickVerticalMp4(hit);
    if (!picked) continue;
    if (picked.vertical) vertical.push(picked.url);
    else other.push(picked.url);
  }

  return uniqueUrls([...vertical, ...other]);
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

function uniqueUrls(urls: string[]): string[] {
  return Array.from(new Set(urls));
}
