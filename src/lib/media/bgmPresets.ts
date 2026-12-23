/**
 * 숏폼 업종별 BGM 프리셋
 * public/bgm/*.mp3 정적 파일을 업종 키워드로 매핑합니다.
 */

export const BGM_CAFE_SRC = '/bgm/cafe-lofi.mp3';
export const BGM_BIZ_SRC = '/bgm/biz-clean.mp3';
export const BGM_SHOP_SRC = '/bgm/trendy-up.mp3';
export const DEFAULT_BGM_SRC = BGM_BIZ_SRC;

/** 목소리가 또렷하게 들리도록 BGM 볼륨 12% */
export const BGM_MIX_GAIN = 0.12;
/** 영상 끝 페이드아웃 길이 */
export const BGM_FADE_OUT_SEC = 1.5;

function includesAny(haystack: string, needles: string[]): boolean {
  return needles.some((n) => haystack.includes(n));
}

/**
 * 워크스페이스 업종 문자열(영문 id 또는 한글 업종명)에 맞는 BGM 경로를 반환합니다.
 * - cafe / 카페·음식점 → cafe-lofi
 * - clinic / law / realestate (병원·법률·부동산) → biz-clean
 * - shop / 온라인 쇼핑몰 → trendy-up
 * - 그 외 → biz-clean
 */
export function resolveBgmSrc(industry?: string | null): string {
  const raw = (industry || '').trim().toLowerCase();
  if (!raw) return DEFAULT_BGM_SRC;

  if (
    includesAny(raw, [
      'cafe',
      '카페',
      '음식',
      '맛집',
      '식당',
      '베이커리',
      '디저트',
      '레스토랑',
      '푸드',
      '브런치',
    ])
  ) {
    return BGM_CAFE_SRC;
  }

  if (
    includesAny(raw, [
      'shop',
      '쇼핑',
      '쇼핑몰',
      '커머스',
      '이커머스',
      '스토어',
      '온라인몰',
      '스마트스토어',
    ])
  ) {
    return BGM_SHOP_SRC;
  }

  if (
    includesAny(raw, [
      'clinic',
      '병원',
      '클리닉',
      '의원',
      '피부과',
      '치과',
      '한의원',
      '재활',
      '정형',
      '의학과',
      '물리치료',
      '도수',
      'law',
      'legal',
      '법률',
      '변호사',
      '세무',
      '법무',
      'realestate',
      'estate',
      '부동산',
      '중개',
      '인테리어',
    ])
  ) {
    return BGM_BIZ_SRC;
  }

  return DEFAULT_BGM_SRC;
}
