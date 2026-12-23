import type { CardSlide } from '../marketing/types';
import { photorealFallbackAt, photorealFallbackPool } from './sceneImageFallbacks';

const EVIDENCE_HINTS = [
  '영업',
  '시간',
  '오픈',
  '마감',
  '예약',
  '위치',
  '주차',
  '상담',
  '진료',
  '배송',
  '교환',
  '준비',
];

export function resolveSlideVisualUrl(slide: CardSlide, industry: string | undefined, index: number): string {
  return (slide.backgroundImageUrl || slide.imageUrl || '').trim() || photorealFallbackAt(industry, index);
}

export async function embedImageAsDataUrl(url: string): Promise<string | null> {
  const trimmed = (url || '').trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('data:image/')) return trimmed;

  try {
    const res = await fetch(trimmed, { cache: 'no-store' });
    if (!res.ok) return null;
    const mime = (res.headers.get('content-type') || 'image/jpeg').split(';')[0].trim() || 'image/jpeg';
    if (!/^image\//i.test(mime)) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength < 32) return null;
    return `data:${mime};base64,${buf.toString('base64')}`;
  } catch (err: any) {
    console.warn('[CARD VISUALS] Failed to load image:', trimmed, err?.message || err);
    return null;
  }
}

export async function resolveRenderableSlideImage(
  slide: CardSlide,
  industry: string | undefined,
  index: number
): Promise<string> {
  const candidates = [
    slide.backgroundImageUrl,
    slide.imageUrl,
    ...photorealFallbackPool(industry).map((_, offset) => photorealFallbackAt(industry, index + offset)),
  ]
    .map((url) => (url || '').trim())
    .filter(Boolean);

  const seen = new Set<string>();
  for (const candidate of candidates) {
    if (seen.has(candidate)) continue;
    seen.add(candidate);
    const embedded = await embedImageAsDataUrl(candidate);
    if (embedded) return embedded;
  }

  throw new Error(`Slide ${index + 1} has no renderable visual after fallback retries.`);
}

export async function prepareRenderableSlides(
  slides: CardSlide[],
  industry?: string
): Promise<CardSlide[]> {
  const prepared: CardSlide[] = [];
  for (let i = 0; i < slides.length; i++) {
    try {
      const visual = await resolveRenderableSlideImage(slides[i], industry, i);
      prepared.push({
        ...slides[i],
        imageUrl: visual,
        backgroundImageUrl: visual,
      });
    } catch (err: any) {
      console.warn(`[CARD VISUALS] Slide ${i + 1} has no visual, excluding it:`, err?.message || err);
    }
  }
  if (prepared.length === 0) {
    throw new Error('No card slides have a renderable visual.');
  }
  return prepared;
}

function profileHaystack(valueProposition?: string, industry?: string): string {
  return `${valueProposition || ''} ${industry || ''}`.replace(/\s+/g, ' ').trim();
}

function clampEvidence(text: string, maxLen = 28): string {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  return clean.length <= maxLen ? clean : clean.slice(0, maxLen).trim();
}

export function extractProfileEvidence(valueProposition?: string, industry?: string): string {
  const source = (valueProposition || '').replace(/\s+/g, ' ').trim();
  if (!source) return '';

  const sentences = source.split(/(?<=[.!?。]|다\.|요\.|니다\.)\s+/).map((s) => s.trim()).filter(Boolean);
  const hit = sentences.find((sentence) => EVIDENCE_HINTS.some((hint) => sentence.includes(hint)));
  if (hit) return clampEvidence(hit);

  const hinted = EVIDENCE_HINTS.find((hint) => source.includes(hint));
  if (!hinted) return '';
  const idx = source.indexOf(hinted);
  const start = Math.max(0, idx - 8);
  return clampEvidence(source.slice(start, start + 28));
}

export function resolveSlideEvidence(
  rawEvidence: string | undefined,
  valueProposition?: string,
  industry?: string
): string {
  const profile = profileHaystack(valueProposition, industry);
  const candidate = clampEvidence(rawEvidence || '');
  if (candidate && profile) {
    const grounded = candidate
      .split(/[\s,./·]+/)
      .filter((token) => token.length >= 2)
      .some((token) => profile.includes(token));
    if (grounded) return candidate;
  }
  return extractProfileEvidence(valueProposition, industry);
}
