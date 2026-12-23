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

function asSlide(slide: Partial<CardSlide> | undefined, slideNumber: number, fallbackTitle: string, fallbackDescription: string): CardSlide {
  return {
    slide_number: slideNumber,
    title: (slide?.title || fallbackTitle).trim() || fallbackTitle,
    description: (slide?.description || fallbackDescription).trim() || fallbackDescription,
    evidence: slide?.evidence,
    imageUrl: slide?.imageUrl,
    backgroundImageUrl: slide?.backgroundImageUrl,
  };
}

/** 카드뉴스는 표지 1장 + 정보 2장 + 안내 1장, 총 4장으로 맞춥니다. */
export function normalizeEditorialCardDeck(slides: CardSlide[] | null | undefined): CardSlide[] {
  const kept = dropDefaultExcludedSlides(slides).filter(Boolean);
  const cover = kept[0];
  const last = kept.length > 1 ? kept[kept.length - 1] : undefined;
  const middle = kept.length > 2 ? kept.slice(1, -1) : kept.slice(1);
  const infoSource = middle.length > 0 ? middle : kept.slice(0, 1);

  const infoA = asSlide(
    infoSource[0],
    2,
    cover?.title || '핵심 정보',
    cover?.description || '방문 전에 확인할 내용을 정리했습니다.'
  );
  const infoB = asSlide(
    infoSource[1] || infoSource[0],
    3,
    '확인 체크리스트',
    infoSource[0]?.description || cover?.description || '필요한 항목을 순서대로 확인하세요.'
  );
  const guide = asSlide(
    last && last !== cover ? last : cover,
    4,
    '운영 안내',
    last?.description || cover?.description || '시간과 위치, 예약 방법을 확인하세요.'
  );

  return [
    asSlide(cover, 1, '안내', '자세한 내용은 카드에서 확인하세요.'),
    { ...infoA, imageUrl: undefined, backgroundImageUrl: undefined },
    { ...infoB, imageUrl: undefined, backgroundImageUrl: undefined },
    { ...guide, imageUrl: undefined, backgroundImageUrl: undefined },
  ];
}

/** 저장된 아웃트로·빈 POINT 장은 표시 목록에서 제외하고, 4장 구성은 그대로 보여 줍니다. */
export function visibleCardImageUrls(
  urls: string[] | null | undefined,
  slides?: Array<Pick<CardSlide, 'title' | 'description'> & { imageUrl?: string | null; backgroundImageUrl?: string | null }> | null
): string[] {
  const images = (urls || []).filter(Boolean);
  if (images.length === 0) return images;

  const sourceSlides = slides || [];
  const visibleIndexes = images
    .map((_, idx) => idx)
    .filter((idx) => {
      const slide = sourceSlides[idx];
      if (isLegacyOutroSlide(slide) || isEmptyPointSlide(slide)) return false;
      return true;
    });

  const visible = (visibleIndexes.length > 0 ? visibleIndexes.map((idx) => images[idx]) : images).filter(Boolean);
  return visible.slice(0, 4);
}

export { slideHasVisual };
