/**
 * 정적 실사 폴백은 genreMediaGuard Allowlist만 반환합니다.
 * 허용 후보가 없으면 빈 문자열을 돌려 no_photo_template로 강등합니다.
 */

import {
  genrePhotoAllowlist,
  isAllowlistedPhotoUrl,
  isNoPhotoTemplate,
  isUsablePhotoUrl,
  isUserUploadedImageUrl,
  NO_PHOTO_TEMPLATE,
  pickAllowlistPhoto,
  resolvePriorityPhoto,
} from './genreMediaGuard';

export { isUserUploadedImageUrl, NO_PHOTO_TEMPLATE };

export function photorealFallbackPool(industry?: string | null): string[] {
  return genrePhotoAllowlist(industry);
}

export function photorealFallbackCandidates(
  industry: string | null | undefined,
  sceneIndex: number
): string[] {
  const pool = photorealFallbackPool(industry);
  if (pool.length === 0) return [];
  const start = ((sceneIndex % pool.length) + pool.length) % pool.length;
  return pool.map((_, offset) => pool[(start + offset) % pool.length]);
}

export function photorealFallbackAt(industry: string | null | undefined, sceneIndex: number): string {
  return pickAllowlistPhoto(industry, sceneIndex) || '';
}

/** 업로드·Allowlist가 아닌 URL은 비우고, 같은 URL을 다시 채우지 않습니다. */
export function fillMissingSceneImageUrls(
  urls: (string | undefined)[],
  industry?: string | null
): string[] {
  const used: string[] = [];
  return urls.map((url, idx) => {
    const trimmed = (url || '').trim();
    if (trimmed && isUsablePhotoUrl(trimmed, industry) && !used.includes(trimmed)) {
      used.push(trimmed);
      return trimmed;
    }
    const picked = pickAllowlistPhoto(industry, idx, used);
    if (picked) {
      used.push(picked);
      return picked;
    }
    return '';
  });
}

export function isBlockedCardBackgroundUrl(url?: string | null, industry?: string | null): boolean {
  const raw = (url || '').trim();
  if (!raw || isUserUploadedImageUrl(raw) || raw.startsWith('data:image/')) return false;
  return !isAllowlistedPhotoUrl(raw, industry);
}

export function isClinicFallbackIndustry(industry?: string | null): boolean {
  return /clinic|병원|클리닉|의원|재활|물리치료|도수|의학과|치과|hospital|medical|physio/i.test(industry || '');
}

export function prioritizeUserImagesThenFallback(
  urls: (string | undefined)[],
  industry?: string | null
): string[] {
  return fillMissingSceneImageUrls(urls, industry);
}

export function resolveSafeScenePhoto(
  industry: string | null | undefined,
  sceneIndex: number,
  candidateUrl?: string | null,
  usedUrls: string[] = []
): string {
  const resolved = resolvePriorityPhoto({
    industry,
    candidateUrl,
    uploadedUrl: candidateUrl,
    slotIndex: sceneIndex,
    usedUrls,
  });
  return resolved.mode === 'no_photo_template' ? '' : resolved.url;
}

export { isAllowlistedPhotoUrl, isNoPhotoTemplate };
