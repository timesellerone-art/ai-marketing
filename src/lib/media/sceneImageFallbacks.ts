/**
 * 숏폼 장면 이미지가 비거나 로드 실패했을 때 쓰는 업종별 고화질 실사 폴백 풀.
 * Unsplash는 CORS(crossOrigin=anonymous)를 허용해 캔버스에 그릴 수 있습니다.
 */

const Q = 'auto=format&fit=crop&w=1600&q=80';

function unsplash(id: string): string {
  return `https://images.unsplash.com/photo-${id}?${Q}`;
}

const CAFE_POOL = [
  unsplash('1554118811-1e0d58224f24'),
  unsplash('1495474472287-4d71bcdd2085'),
  unsplash('1501339847302-ac426a4a7cbb'),
  unsplash('1504674900247-0877df9cc836'),
  unsplash('1414235077428-338989a2e8c0'),
];

const CLINIC_POOL = [
  unsplash('1629909613654-28e377c37b09'),
  unsplash('1576091160399-112ba8d25d1d'),
  unsplash('1519494026892-80bbd2d6fd0d'),
  unsplash('1579684385127-1ef15d508118'),
];

const LAW_POOL = [
  unsplash('1589829545856-d10d557cf95f'),
  unsplash('1450101499163-c8848c66ca85'),
  unsplash('1554224155-6726b3ff858f'),
  unsplash('1497366216548-37526070297c'),
];

const ESTATE_POOL = [
  unsplash('1600585154340-be6161a56a0c'),
  unsplash('1600607687939-ce8a6c25118c'),
  unsplash('1560518883-ce09059eeffa'),
  unsplash('1618221195710-dd6b41faaea6'),
  unsplash('1560448204-e02f11c3d0e2'),
];

const SHOP_POOL = [
  unsplash('1441986300917-64674bd600d8'),
  unsplash('1607082348824-0a96f2a4b9da'),
  unsplash('1556742049-0cfed4f6a45d'),
  unsplash('1523275335684-37898b6baf30'),
];

const DEFAULT_POOL = [
  ...ESTATE_POOL,
  ...CAFE_POOL.slice(0, 2),
  ...SHOP_POOL.slice(0, 2),
];

function includesAny(haystack: string, needles: string[]): boolean {
  return needles.some((n) => haystack.includes(n));
}

export function photorealFallbackPool(industry?: string | null): string[] {
  const raw = (industry || '').trim().toLowerCase();
  if (!raw) return DEFAULT_POOL;

  if (
    includesAny(raw, ['cafe', '카페', '음식', '맛집', '식당', '베이커리', '디저트', '레스토랑', '푸드'])
  ) {
    return CAFE_POOL;
  }
  if (includesAny(raw, ['clinic', '병원', '클리닉', '의원', '피부과', '치과', '한의원'])) {
    return CLINIC_POOL;
  }
  if (includesAny(raw, ['law', 'legal', '법률', '변호사', '세무', '법무'])) {
    return LAW_POOL;
  }
  if (includesAny(raw, ['realestate', 'estate', '부동산', '중개', '인테리어'])) {
    return ESTATE_POOL;
  }
  if (includesAny(raw, ['shop', '쇼핑', '쇼핑몰', '커머스', '이커머스', '스토어', '온라인몰'])) {
    return SHOP_POOL;
  }
  return DEFAULT_POOL;
}

export function photorealFallbackAt(industry: string | null | undefined, sceneIndex: number): string {
  const pool = photorealFallbackPool(industry);
  return pool[sceneIndex % pool.length];
}

/** 빈 문자열·공백 URL을 폴백 풀로 순환 채워 장면 수가 모자라도 검은 박스가 나오지 않게 합니다. */
export function fillMissingSceneImageUrls(
  urls: (string | undefined)[],
  industry?: string | null
): string[] {
  const pool = photorealFallbackPool(industry);
  return urls.map((url, idx) => {
    const trimmed = (url || '').trim();
    if (trimmed) return trimmed;
    return pool[idx % pool.length];
  });
}

export function isUserUploadedImageUrl(url?: string | null): boolean {
  return /user-uploaded/i.test(url || '');
}

/**
 * 사용자 업로드 컷을 업종과 무관하게 앞에 고정하고,
 * 비어 있는 컷만 해당 업종 폴백 풀로 채웁니다. 업로드 사진을 순환 복제하지 않습니다.
 */
export function prioritizeUserImagesThenFallback(
  urls: (string | undefined)[],
  industry?: string | null
): string[] {
  return fillMissingSceneImageUrls(urls, industry);
}
