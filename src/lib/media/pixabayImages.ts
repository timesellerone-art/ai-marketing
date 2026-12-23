import { stockSearchQueries, hitLooksUnsafe } from './stockVideoFilters';

const PIXABAY_HOSTS = new Set(['pixabay.com', 'cdn.pixabay.com']);

export function isPixabayImageUrl(url?: string | null): boolean {
  try {
    const parsed = new URL(String(url || ''));
    return parsed.protocol === 'https:' && (
      PIXABAY_HOSTS.has(parsed.hostname) || parsed.hostname.endsWith('.pixabay.com')
    );
  } catch {
    return false;
  }
}

export function pixabayProxyUrl(url: string): string {
  return `/api/media/pixabay-proxy?url=${encodeURIComponent(url)}`;
}

export async function searchPixabaySceneImages(params: {
  apiKey: string;
  queries: string[];
  industry?: string | null;
}): Promise<string[]> {
  const defaults = stockSearchQueries(params.industry);
  const used = new Set<string>();
  const urls: string[] = [];

  for (let i = 0; i < params.queries.length; i++) {
    const sceneQuery = sanitizeImageQuery(params.queries[i]);
    const candidates = uniqueQueries([
      sceneQuery,
      defaults.primaryQuery,
      defaults.fallbackQuery,
    ]);

    let picked = '';
    for (const query of candidates) {
      const hits = await searchPixabayPhotos(params.apiKey, query, params.industry);
      const next = hits.find((url) => !used.has(url));
      if (next) {
        picked = next;
        break;
      }
    }

    if (picked) used.add(picked);
    urls.push(picked);
  }

  return urls;
}

async function searchPixabayPhotos(
  apiKey: string,
  query: string,
  industry?: string | null
): Promise<string[]> {
  const safeQuery = sanitizeImageQuery(query);
  if (!safeQuery) return [];

  const orientations = ['vertical', 'all'] as const;
  for (const orientation of orientations) {
    const apiUrl =
      `https://pixabay.com/api/?key=${encodeURIComponent(apiKey)}` +
      `&q=${encodeURIComponent(safeQuery)}` +
      `&image_type=photo&orientation=${orientation}&per_page=12&safesearch=true`;

    const res = await fetch(apiUrl, { cache: 'no-store' });
    if (!res.ok) {
      console.warn('[PIXABAY IMAGES] HTTP', res.status, safeQuery);
      continue;
    }

    const data = await res.json();
    const hits = Array.isArray(data?.hits) ? data.hits : [];
    const urls: string[] = [];
    for (const hit of hits) {
      const tags = String(hit?.tags || '');
      if (hitLooksUnsafe(tags, safeQuery, industry)) continue;
      const url = String(hit?.largeImageURL || hit?.webformatURL || '').trim();
      if (isPixabayImageUrl(url)) urls.push(url);
    }
    if (urls.length) return urls;
  }

  return [];
}

function sanitizeImageQuery(query?: string | null): string {
  return String(query || '')
    .replace(/[^\w\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

function uniqueQueries(queries: string[]): string[] {
  return Array.from(new Set(queries.map((query) => sanitizeImageQuery(query)).filter(Boolean)));
}
