/**
 * 실사 폴백은 업로드 사진만 유지합니다.
 * 사진이 없거나 매칭이 실패하면 빈 문자열을 돌려 no_photo_template로 강등합니다.
 */

import {
  isAllowlistedPhotoUrl,
  isNoPhotoTemplate,
  isUsablePhotoUrl,
  isUserUploadedImageUrl,
  NO_PHOTO_TEMPLATE,
  resolvePriorityPhoto,
} from './genreMediaGuard';

export { isUserUploadedImageUrl, NO_PHOTO_TEMPLATE };

export function photorealFallbackPool(_industry?: string | null): string[] {
  return [];
}

export function photorealFallbackCandidates(
  _industry: string | null | undefined,
  _sceneIndex: number
): string[] {
  return [];
}

export function photorealFallbackAt(_industry: string | null | undefined, _sceneIndex: number): string {
  return '';
}

/** 업로드·생성 컷만 남기고, 같은 URL 재사용과 스톡 채우기를 하지 않습니다. */
export function fillMissingSceneImageUrls(
  urls: (string | undefined)[],
  industry?: string | null
): string[] {
  const used: string[] = [];
  return urls.map((url) => {
    const trimmed = (url || '').trim();
    if (trimmed && isUsablePhotoUrl(trimmed, industry) && !used.includes(trimmed) && isUserUploadedImageUrl(trimmed)) {
      used.push(trimmed);
      return trimmed;
    }
    if (
      trimmed &&
      isUsablePhotoUrl(trimmed, industry) &&
      !used.includes(trimmed) &&
      !/images\.unsplash\.com|images\.pexels\.com|pixabay\.com|cdn\.pixabay\.com/i.test(trimmed)
    ) {
      used.push(trimmed);
      return trimmed;
    }
    return '';
  });
}

export function isBlockedCardBackgroundUrl(url?: string | null, industry?: string | null): boolean {
  const raw = (url || '').trim();
  if (!raw || isUserUploadedImageUrl(raw) || raw.startsWith('data:image/')) return false;
  return true;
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
    allowStockPhoto: false,
  });
  return resolved.mode === 'no_photo_template' ? '' : resolved.url;
}

export { isAllowlistedPhotoUrl, isNoPhotoTemplate };
