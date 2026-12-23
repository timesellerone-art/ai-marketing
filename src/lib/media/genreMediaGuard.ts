/**
 * 전 장르 공통 미디어 가드.
 * 업종을 정규화하고, 장르별 안전 실사 Allowlist만 통과시킵니다.
 * 후보가 없으면 스톡을 다시 찾지 않고 no_photo_template로 강등합니다.
 */

export const NO_PHOTO_TEMPLATE = 'no_photo_template';

export type GenreKey =
  | 'medical_rehab'
  | 'cafe_fnb'
  | 'real_estate'
  | 'home_service'
  | 'retail_beauty'
  | 'default_general';

export interface GenreMood {
  background: string;
  backgroundAlt: string;
  text: string;
  muted: string;
  line: string;
  accent: string;
  accentText: string;
  cover: string;
  coverText: string;
  coverMuted: string;
  frame: string;
  card: string;
  point: string;
}

const Q = 'auto=format&fit=crop&crop=focalpoint&fp-x=0.5&fp-y=0.62&w=1080&h=1350&q=80';

function unsplash(id: string): string {
  return `https://images.unsplash.com/photo-${id}?${Q}`;
}

function includesAny(haystack: string, needles: string[]): boolean {
  return needles.some((needle) => haystack.includes(needle));
}

/** 장르별 안전 실사. 치과 체어·수술실·수술복·간판 외관·무관 인물 컷은 넣지 않습니다. */
export const GENRE_PHOTO_ALLOWLIST: Record<GenreKey, string[]> = {
  medical_rehab: [],
  cafe_fnb: [
    unsplash('1495474472287-4d71bcdd2085'),
    unsplash('1498804103079-a6351b050096'),
    unsplash('1511920170033-f8396924c348'),
    unsplash('1447933601403-0c6688de566e'),
    unsplash('1509042239860-f550ce710b93'),
  ],
  real_estate: [
    unsplash('1600607687939-ce8a6c25118c'),
    unsplash('1618221195710-dd6b41faaea6'),
    unsplash('1560448204-e02f11c3d0e2'),
    unsplash('1493809842364-78817add7ffb'),
  ],
  home_service: [
    unsplash('1560448204-e02f11c3d0e2'),
    unsplash('1493809842364-78817add7ffb'),
    unsplash('1600210492486-724fe5c67fb0'),
    unsplash('1434030216411-0b793f4b4173'),
  ],
  retail_beauty: [
    unsplash('1523275335684-37898b6baf30'),
    unsplash('1505740420928-5e560c06d30e'),
    unsplash('1616486338812-3dadae4b4ace'),
  ],
  default_general: [
    unsplash('1434030216411-0b793f4b4173'),
    unsplash('1455390582262-044cdead277a'),
    unsplash('1497366216548-37526070297c'),
    unsplash('1450101499163-c8848c66ca85'),
    unsplash('1589829545856-d10d557cf95f'),
  ],
};

export const GENRE_STOCK_ALLOWLIST: Record<GenreKey, string[]> = {
  medical_rehab: ['stretching', 'physical therapy', 'consultation desk', 'massage room', 'rehab exercise'],
  cafe_fnb: ['coffee pouring', 'cafe table', 'barista hands', 'latte close-up', 'bakery counter'],
  real_estate: ['apartment interior', 'living room keys', 'document desk', 'home inspection', 'moving boxes'],
  home_service: ['home repair tools', 'technician hands', 'pipe inspection', 'workshop table', 'maintenance close-up'],
  retail_beauty: ['product close-up', 'hands packaging', 'retail shelf', 'unboxing table', 'fabric detail'],
  default_general: ['office desk work', 'hands writing notes', 'modern interior', 'laptop workspace', 'consultation desk'],
};

export const GENRE_MOODS: Record<GenreKey, GenreMood> = {
  medical_rehab: {
    background: '#F8F5F0',
    backgroundAlt: '#F3EEE6',
    text: '#0F172A',
    muted: '#475569',
    line: '#E4D8C8',
    accent: '#C5A880',
    accentText: '#0F172A',
    cover: '#0F172A',
    coverText: '#F8F5F0',
    coverMuted: '#D6CBBA',
    frame: '#C5A880',
    card: '#FFFFFF',
    point: '#C5A880',
  },
  cafe_fnb: {
    background: '#FAF6F0',
    backgroundAlt: '#F3EBE1',
    text: '#2B1E1A',
    muted: '#6B5348',
    line: '#E6D5C6',
    accent: '#B4654A',
    accentText: '#FAF6F0',
    cover: '#2B1E1A',
    coverText: '#FAF6F0',
    coverMuted: '#E4D2C4',
    frame: '#B4654A',
    card: '#FFFFFF',
    point: '#B4654A',
  },
  real_estate: {
    background: '#F4F4F2',
    backgroundAlt: '#EBEBE8',
    text: '#132A1E',
    muted: '#4A5568',
    line: '#D5D8D4',
    accent: '#132A1E',
    accentText: '#F4F4F2',
    cover: '#132A1E',
    coverText: '#F4F4F2',
    coverMuted: '#C5CDC8',
    frame: '#4A5568',
    card: '#FFFFFF',
    point: '#4A5568',
  },
  home_service: {
    background: '#F4F4F2',
    backgroundAlt: '#EBEBE8',
    text: '#132A1E',
    muted: '#4A5568',
    line: '#D5D8D4',
    accent: '#132A1E',
    accentText: '#F4F4F2',
    cover: '#132A1E',
    coverText: '#F4F4F2',
    coverMuted: '#C5CDC8',
    frame: '#4A5568',
    card: '#FFFFFF',
    point: '#4A5568',
  },
  retail_beauty: {
    background: '#FAFAFA',
    backgroundAlt: '#F4F4F5',
    text: '#18181B',
    muted: '#52525B',
    line: '#E4E4E7',
    accent: '#9F6B6B',
    accentText: '#FAFAFA',
    cover: '#18181B',
    coverText: '#FAFAFA',
    coverMuted: '#D4D4D8',
    frame: '#9F6B6B',
    card: '#FFFFFF',
    point: '#9F6B6B',
  },
  default_general: {
    background: '#FAFAFA',
    backgroundAlt: '#F4F4F5',
    text: '#18181B',
    muted: '#52525B',
    line: '#E4E4E7',
    accent: '#9F6B6B',
    accentText: '#FAFAFA',
    cover: '#18181B',
    coverText: '#FAFAFA',
    coverMuted: '#D4D4D8',
    frame: '#A1A1AA',
    card: '#FFFFFF',
    point: '#9F6B6B',
  },
};

/** 숏폼 스톡 태그에서 장르와 무관하게 제외하는 공통 장면 */
export const COMMON_UNSAFE_SCENE_TERMS = [
  'surgery',
  'operating room',
  'operatingroom',
  'dental',
  'dentist',
  'dentist chair',
  'surgical',
  'scrubs',
  'blood',
  'needle',
  'syringe',
  'injection',
  'emergency',
  'hospital sign',
  'street sign',
  'storefront',
  'shop sign',
  'store entrance',
  'building exterior',
  'facade',
  'pitching',
  'baseball',
  'soccer park',
];

export function normalizeGenre(industry?: string | null): GenreKey {
  const raw = (industry || '').trim().toLowerCase();
  if (!raw) return 'default_general';
  if (includesAny(raw, ['cafe', '카페', '음식', '맛집', '식당', '베이커리', '디저트', '레스토랑', '푸드', 'fnb'])) {
    return 'cafe_fnb';
  }
  if (
    includesAny(raw, [
      'clinic',
      '병원',
      '클리닉',
      '의원',
      '한의원',
      '재활',
      '정형',
      '의학과',
      '물리치료',
      '도수',
      'hospital',
      'medical',
      'physio',
      '치과',
    ])
  ) {
    return 'medical_rehab';
  }
  if (includesAny(raw, ['realestate', 'estate', '부동산', '중개'])) {
    return 'real_estate';
  }
  if (includesAny(raw, ['인테리어', '설비', '시공', '수리', '청소', '이사', 'home', 'facility', 'hvac', 'plumbing'])) {
    return 'home_service';
  }
  if (includesAny(raw, ['shop', '쇼핑', '쇼핑몰', '커머스', '이커머스', '스토어', '온라인몰', '뷰티', '미용', '피부', 'beauty', 'retail'])) {
    return 'retail_beauty';
  }
  return 'default_general';
}

export function isUserUploadedImageUrl(url?: string | null): boolean {
  return /user-uploaded/i.test(url || '');
}

export function isNoPhotoTemplate(url?: string | null): boolean {
  const raw = (url || '').trim();
  return !raw || raw === NO_PHOTO_TEMPLATE;
}

export function genrePhotoAllowlist(industry?: string | null): string[] {
  return GENRE_PHOTO_ALLOWLIST[normalizeGenre(industry)];
}

export function genreStockAllowlist(industry?: string | null): string[] {
  return GENRE_STOCK_ALLOWLIST[normalizeGenre(industry)];
}

export function genreMood(industry?: string | null): GenreMood {
  return GENRE_MOODS[normalizeGenre(industry)];
}

export function photoIdFromUrl(url?: string | null): string {
  const match = String(url || '').match(/photo-([0-9]+-[a-z0-9]+)/i);
  return match?.[1] || '';
}

export function isAllowlistedPhotoUrl(url?: string | null, industry?: string | null): boolean {
  const id = photoIdFromUrl(url);
  if (!id) return false;
  return genrePhotoAllowlist(industry).some((allowed) => allowed.includes(`photo-${id}`));
}

export function isExternalStockUrl(url?: string | null): boolean {
  return /images\.unsplash\.com|images\.pexels\.com|pixabay\.com|cdn\.pixabay\.com/i.test(url || '');
}

export function isGeneratedMediaUrl(url?: string | null): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed || isNoPhotoTemplate(trimmed) || isExternalStockUrl(trimmed)) return false;
  return trimmed.startsWith('data:image/') || /^https?:\/\//i.test(trimmed);
}

export function isUsablePhotoUrl(url: string | null | undefined, industry?: string | null): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed || isNoPhotoTemplate(trimmed)) return false;
  if (isUserUploadedImageUrl(trimmed) || isGeneratedMediaUrl(trimmed)) return true;
  return isAllowlistedPhotoUrl(trimmed, industry);
}

export function pickAllowlistPhoto(
  industry: string | null | undefined,
  slotIndex: number,
  usedUrls: Iterable<string> = []
): string {
  const pool = genrePhotoAllowlist(industry);
  if (pool.length === 0) return '';
  const used = new Set(Array.from(usedUrls).map((url) => photoIdFromUrl(url) || url));
  const start = ((slotIndex % pool.length) + pool.length) % pool.length;
  for (let offset = 0; offset < pool.length; offset++) {
    const candidate = pool[(start + offset) % pool.length];
    const id = photoIdFromUrl(candidate) || candidate;
    if (!used.has(id) && !used.has(candidate)) return candidate;
  }
  return '';
}

export interface ResolvedMedia {
  mode: 'user_photo' | 'allowlist' | 'no_photo_template';
  url: string;
}

/**
 * 1순위 업로드 사진, 2순위 장르 Allowlist, 3순위 no_photo_template.
 * 카드 표지·블로그 대표 이미지가 같은 순서를 씁니다.
 */
export function resolvePriorityPhoto(params: {
  industry?: string | null;
  uploadedUrl?: string | null;
  candidateUrl?: string | null;
  slotIndex?: number;
  usedUrls?: Iterable<string>;
  allowStockPhoto?: boolean;
}): ResolvedMedia {
  const uploaded = (params.uploadedUrl || '').trim();
  if (uploaded && isUserUploadedImageUrl(uploaded)) {
    return { mode: 'user_photo', url: uploaded };
  }

  const candidate = (params.candidateUrl || '').trim();
  if (candidate && isUserUploadedImageUrl(candidate)) {
    return { mode: 'user_photo', url: candidate };
  }
  if (candidate && isGeneratedMediaUrl(candidate)) {
    return { mode: 'allowlist', url: candidate };
  }

  if (params.allowStockPhoto === true) {
    if (candidate && isAllowlistedPhotoUrl(candidate, params.industry)) {
      const used = new Set(Array.from(params.usedUrls || []).map((url) => photoIdFromUrl(url) || url));
      const id = photoIdFromUrl(candidate) || candidate;
      if (!used.has(id) && !used.has(candidate)) {
        return { mode: 'allowlist', url: candidate };
      }
    }
    const picked = pickAllowlistPhoto(params.industry, params.slotIndex || 0, params.usedUrls);
    if (picked) return { mode: 'allowlist', url: picked };
  }

  return { mode: 'no_photo_template', url: '' };
}

export function resolveBlogCoverPhoto(params: {
  industry?: string | null;
  uploadedUrl?: string | null;
  candidateUrl?: string | null;
  allowStockPhoto?: boolean;
}): ResolvedMedia {
  return resolvePriorityPhoto({
    ...params,
    slotIndex: 0,
    allowStockPhoto: params.allowStockPhoto === true,
  });
}

function hasTerm(haystack: string, term: string): boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return new RegExp(`(?:^|[^a-z])${escaped}(?:$|[^a-z])`, 'i').test(haystack);
}

const MEDICAL_OFFTOPIC_SCENE_TERMS = [
  'living room',
  'livingroom',
  'sofa',
  'couch',
  'bedroom',
  'apartment interior',
  'home interior',
];

export function stockTagsLookUnsafe(tags: string, query = '', industry?: string | null): boolean {
  const haystack = `${tags} ${query}`.toLowerCase();
  if (COMMON_UNSAFE_SCENE_TERMS.some((term) => hasTerm(haystack, term))) return true;
  if (normalizeGenre(industry) === 'medical_rehab') {
    return MEDICAL_OFFTOPIC_SCENE_TERMS.some((term) => hasTerm(haystack, term) || haystack.includes(term));
  }
  return false;
}

export function scoreAllowlistedStockHit(tags: string, industry?: string | null): number {
  const haystack = (tags || '').toLowerCase();
  if (stockTagsLookUnsafe(haystack, '', industry)) return -100;
  let score = 0;
  for (const keyword of genreStockAllowlist(industry)) {
    const parts = keyword.split(/\s+/).filter((part) => part.length >= 4);
    if (haystack.includes(keyword)) score += 6;
    else if (parts.some((part) => haystack.includes(part))) score += 2;
  }
  return score;
}

export function stockHitMeetsAllowlist(tags: string, industry?: string | null): boolean {
  return scoreAllowlistedStockHit(tags, industry) >= 2;
}
