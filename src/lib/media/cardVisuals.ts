import type { CardSlide } from '../marketing/types';
import { normalizeEditorialCardDeck } from './cardDisplay';
import {
  isUserUploadedImageUrl,
  resolveBlogCoverPhoto,
  resolvePriorityPhoto,
} from './genreMediaGuard';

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
  if (index > 0) return '';
  const uploaded = [slide.backgroundImageUrl, slide.imageUrl].find((url) => isUserUploadedImageUrl(url));
  return resolveBlogCoverPhoto({
    industry,
    uploadedUrl: uploaded,
    candidateUrl: slide.backgroundImageUrl || slide.imageUrl,
  }).url;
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
  if (index > 0) return '';

  const uploaded = [slide.backgroundImageUrl, slide.imageUrl].find((url) => isUserUploadedImageUrl(url));
  const resolved = resolvePriorityPhoto({
    industry,
    uploadedUrl: uploaded,
    candidateUrl: slide.backgroundImageUrl || slide.imageUrl,
    slotIndex: 0,
  });
  if (resolved.mode === 'no_photo_template' || !resolved.url) return '';

  const embedded = await embedImageAsDataUrl(resolved.url);
  if (embedded) return embedded;

  if (resolved.mode === 'user_photo') {
    const fallback = resolvePriorityPhoto({ industry, slotIndex: 0, allowStockPhoto: true });
    if (fallback.url) {
      const allowlisted = await embedImageAsDataUrl(fallback.url);
      if (allowlisted) return allowlisted;
    }
  }
  return '';
}

export async function prepareRenderableSlides(
  slides: CardSlide[],
  industry?: string
): Promise<CardSlide[]> {
  const deck = normalizeEditorialCardDeck(slides);
  const prepared: CardSlide[] = [];
  for (let i = 0; i < deck.length; i++) {
    const visual = await resolveRenderableSlideImage(deck[i], industry, i);
    prepared.push({
      ...deck[i],
      imageUrl: visual,
      backgroundImageUrl: visual,
    });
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

export function splitEditorialItems(title: string, description: string): string[] {
  const source = `${description || ''}\n${title || ''}`;
  const parts = source
    .split(/\n+|•|·|(?:^|\s)\d+[\.\)]\s+|(?:^|\s)[-–]\s+/)
    .map((part) => part.replace(/\s+/g, ' ').trim())
    .filter((part) => part.length >= 2);
  const unique = Array.from(new Set(parts));
  if (unique.length >= 2) return unique.slice(0, 3);
  const sentence = (description || title || '').replace(/\s+/g, ' ').trim();
  return sentence ? [sentence] : ['확인할 내용을 순서대로 살펴보세요.'];
}

export function extractGuideRows(valueProposition?: string, evidence?: string): {
  hours: Array<{ label: string; value: string }>;
  location: string;
} {
  const source = `${valueProposition || ''} ${evidence || ''}`.replace(/\s+/g, ' ').trim();
  const sentences = source.split(/(?<=[.!?。]|다\.|요\.|니다\.)\s+/).map((s) => s.trim()).filter(Boolean);
  const hourHits = sentences.filter((sentence) => /영업|진료|운영|오픈|마감|휴무|평일|주말|토요일|일요일|오전|오후/.test(sentence));
  const hours = (hourHits.length > 0 ? hourHits : ['프로필에 적힌 운영 시간만 안내합니다.']).slice(0, 4).map((value, idx) => ({
    label: idx === 0 ? '운영·진료' : `안내 ${idx + 1}`,
    value: value.length > 36 ? `${value.slice(0, 36).trim()}` : value,
  }));
  const locationHit = sentences.find((sentence) => /위치|주소|찾아오|역 |로\d|길 /.test(sentence));
  return {
    hours,
    location: locationHit ? (locationHit.length > 42 ? locationHit.slice(0, 42).trim() : locationHit) : '방문 전 위치 안내를 확인해 주세요.',
  };
}
