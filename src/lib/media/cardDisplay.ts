import type { CardSlide } from '../marketing/types';

export function isLegacyOutroSlide(slide?: Pick<CardSlide, 'title' | 'description'> | null): boolean {
  return /핵심 요약|실천하기/.test(`${slide?.title || ''} ${slide?.description || ''}`);
}

export function isEmptyPointSlide(slide?: Pick<CardSlide, 'title' | 'description'> | null): boolean {
  const title = (slide?.title || '').replace(/\s+/g, ' ').trim();
  const description = (slide?.description || '').replace(/\s+/g, ' ').trim();
  if (/^POINT\s*0?\d+$/i.test(title) && description.length === 0) return true;
  return /^POINT(\s*0?\d+)?$/i.test(title);
}

function slideHasVisual(slide?: { imageUrl?: string | null; backgroundImageUrl?: string | null } | null): boolean {
  return Boolean((slide?.imageUrl || '').trim() || (slide?.backgroundImageUrl || '').trim());
}

export function dropDefaultExcludedSlides<T extends Pick<CardSlide, 'title' | 'description'>>(slides: T[] | null | undefined): T[] {
  const source = slides || [];
  const kept = source.filter((slide) => !isLegacyOutroSlide(slide) && !isEmptyPointSlide(slide));
  return kept.length > 0 ? kept : source.slice(0, 1);
}

/** 저장된 아웃트로·빈 POINT 장은 표시 목록에서 제외합니다. */
export function visibleCardImageUrls(
  urls: string[] | null | undefined,
  slides?: Array<Pick<CardSlide, 'title' | 'description'> & { imageUrl?: string | null; backgroundImageUrl?: string | null }> | null
): string[] {
  const images = (urls || []).filter(Boolean);
  if (images.length === 0) return images;

  const sourceSlides = slides || [];
  const legacyRender = sourceSlides.length > 0 && sourceSlides.every((slide) => !slideHasVisual(slide));
  const visibleIndexes = images
    .map((_, idx) => idx)
    .filter((idx) => {
      const slide = sourceSlides[idx];
      if (isLegacyOutroSlide(slide) || isEmptyPointSlide(slide)) return false;
      if (legacyRender && sourceSlides.length >= 5 && idx === sourceSlides.length - 1) return false;
      if (legacyRender && idx > 0 && idx < sourceSlides.length - 1) return false;
      return true;
    });

  if (visibleIndexes.length > 0) return visibleIndexes.map((idx) => images[idx]).filter(Boolean);
  return images.slice(0, 1);
}
