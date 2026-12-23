import { resolveIndustryFamily } from '../agents/styleGuards';

/** 스톡 영상 검색·결과에서 공통으로 막는 장면 */
export const STOCK_VIDEO_BLACKLIST = [
  'surgery',
  'operating room',
  'operatingroom',
  'dental',
  'dentist',
  'dentist chair',
  'blood',
  'needle',
  'emergency',
  'hospital sign',
  'street sign',
  'storefront',
  'shop sign',
  'store entrance',
  'building exterior',
  'facade',
];

/** 0~3초 훅에서 빼는 의미 없는 클로즈업·빈 배경 */
export const HOOK_REJECT_TAGS = [
  'ear',
  'ears',
  'jaw',
  'chin',
  'blur',
  'blurry',
  'bokeh',
  'empty wall',
  'blank wall',
  'abstract',
  'out of focus',
];

const ALLOW_BY_FAMILY: Record<string, string[]> = {
  clinic: [
    'office neck pain',
    'stretching',
    'physical therapy',
    'massage room',
    'consultation desk',
  ],
  estate: [
    'apartment interior',
    'living room keys',
    'document desk',
    'home inspection',
    'moving boxes',
  ],
  law: [
    'consultation desk',
    'document review',
    'office meeting',
    'signing papers',
    'bookshelf office',
  ],
  cafe: [
    'coffee pouring',
    'cafe table',
    'barista hands',
    'latte close-up',
    'bakery counter',
  ],
  shop: [
    'product close-up',
    'hands packaging',
    'retail shelf',
    'unboxing table',
    'fabric detail',
  ],
  general: [
    'office desk work',
    'hands writing notes',
    'modern interior',
    'laptop workspace',
    'consultation desk',
  ],
};

const FACILITY_ALLOW = [
  'home repair tools',
  'technician hands',
  'pipe inspection',
  'workshop table',
  'maintenance close-up',
];

function includesAny(haystack: string, needles: string[]): boolean {
  return needles.some((needle) => haystack.includes(needle));
}

export function isSensitiveStockIndustry(industry?: string | null): boolean {
  const family = resolveIndustryFamily(industry);
  const raw = (industry || '').toLowerCase();
  return family === 'clinic' || family === 'law' || family === 'estate' || includesAny(raw, ['설비', '시공', '공사', 'facility', 'hvac']);
}

export function stockAllowKeywords(industry?: string | null): string[] {
  const raw = (industry || '').toLowerCase();
  if (includesAny(raw, ['설비', '시공', '공사', 'facility', 'hvac', 'plumbing'])) {
    return FACILITY_ALLOW;
  }
  return ALLOW_BY_FAMILY[resolveIndustryFamily(industry)] || ALLOW_BY_FAMILY.general;
}

export function stockSearchQueries(industry?: string | null): { primaryQuery: string; fallbackQuery: string } {
  const allow = stockAllowKeywords(industry);
  return {
    primaryQuery: allow[0] || 'office desk work',
    fallbackQuery: allow[1] || allow[0] || 'hands writing notes',
  };
}

function hasTerm(haystack: string, term: string): boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return new RegExp(`(?:^|[^a-z])${escaped}(?:$|[^a-z])`, 'i').test(haystack);
}

export function textHitsBlacklist(text: string): boolean {
  const haystack = (text || '').toLowerCase();
  return STOCK_VIDEO_BLACKLIST.some((term) => hasTerm(haystack, term));
}

export function hitLooksUnsafe(tags: string, query = ''): boolean {
  return textHitsBlacklist(`${tags} ${query}`);
}

export function hookLooksWeak(tags: string, industry?: string | null): boolean {
  if (!isSensitiveStockIndustry(industry)) return false;
  const haystack = (tags || '').toLowerCase();
  return HOOK_REJECT_TAGS.some((term) => hasTerm(haystack, term));
}

export function scoreStockHit(tags: string, industry: string | null | undefined, preferHook: boolean): number {
  const haystack = (tags || '').toLowerCase();
  if (hitLooksUnsafe(haystack)) return -100;
  if (preferHook && hookLooksWeak(haystack, industry)) return -50;

  let score = 0;
  for (const keyword of stockAllowKeywords(industry)) {
    const parts = keyword.split(/\s+/).filter((part) => part.length >= 4);
    if (haystack.includes(keyword)) score += 6;
    else if (parts.some((part) => haystack.includes(part))) score += 2;
  }
  if (preferHook && /(person|people|woman|man|patient|client|worker|stretch|therapy|consult)/.test(haystack)) {
    score += 3;
  }
  return score;
}

export function sanitizeStockQuery(value: string): string {
  let next = (value || '')
    .replace(/["'\n]/g, ' ')
    .replace(/[가-힣]+/g, ' ')
    .replace(/\b(storefront|facade|exterior|street|entrance|signboard|logo|surgery|dental|dentist|blood|needle|emergency)\b/gi, ' ');
  for (const term of STOCK_VIDEO_BLACKLIST) {
    next = next.replace(new RegExp(term.replace(/\s+/g, '\\s+'), 'gi'), ' ');
  }
  return next.replace(/\s+/g, ' ').trim().slice(0, 80);
}
