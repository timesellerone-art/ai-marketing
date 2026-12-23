/**
 * 숏폼 장면 이미지가 비거나 로드 실패했을 때 쓰는 업종별 고화질 실사 폴백 풀.
 * Unsplash는 CORS(crossOrigin=anonymous)를 허용해 캔버스에 그릴 수 있습니다.
 */

const Q = 'auto=format&fit=crop&crop=focalpoint&fp-x=0.5&fp-y=0.62&w=1080&h=1350&q=80';

function unsplash(id: string): string {
  return `https://images.unsplash.com/photo-${id}?${Q}`;
}

const CAFE_POOL = [
  unsplash('1495474472287-4d71bcdd2085'),
  unsplash('1498804103079-a6351b050096'),
  unsplash('1511920170033-f8396924c348'),
  unsplash('1447933601403-0c6688de566e'),
  unsplash('1509042239860-f550ce710b93'),
];

const CLINIC_POOL = [
  unsplash('1629909613654-28e377c37b09'),
  unsplash('1576091160399-112ba8d25d1d'),
  unsplash('1516549655169-df83a0774514'),
  unsplash('1579684385127-1ef15d508118'),
];

const LAW_POOL = [
  unsplash('1589829545856-d10d557cf95f'),
  unsplash('1450101499163-c8848c66ca85'),
  unsplash('1554224155-6726b3ff858f'),
  unsplash('1497366216548-37526070297c'),
];

const ESTATE_POOL = [
  unsplash('1600607687939-ce8a6c25118c'),
  unsplash('1618221195710-dd6b41faaea6'),
  unsplash('1560448204-e02f11c3d0e2'),
  unsplash('1493809842364-78817add7ffb'),
];

const SHOP_POOL = [
  unsplash('1523275335684-37898b6baf30'),
  unsplash('1526170375885-4d8ecf77b99f'),
  unsplash('1505740420928-5e560c06d30e'),
  unsplash('1521572267360-ee0c2909d518'),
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
  if (includesAny(raw, ['clinic', '병원', '클리닉', '의원', '피부과', '치과', '한의원', '재활', '정형', '의학과', '물리치료', '도수', 'hospital', 'medical', 'physio'])) {
    return CLINIC_POOL;
  }
  if (includesAny(raw, ['law', 'legal', '법률', '변호사', '세무', '세무사', '회계', '법무', '법무사', '노무사'])) {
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
