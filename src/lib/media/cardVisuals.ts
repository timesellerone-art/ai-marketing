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

export interface InfoBlock {
  title: string;
  body: string;
}

export function resolveSlideVisualUrl(
  slide: CardSlide,
  industry: string | undefined,
  index: number,
  allowStockPhoto = false
): string {
  if (index > 0) return '';
  const uploaded = [slide.backgroundImageUrl, slide.imageUrl].find((url) => isUserUploadedImageUrl(url));
  return resolveBlogCoverPhoto({
    industry,
    uploadedUrl: uploaded,
    candidateUrl: uploaded || (allowStockPhoto ? slide.backgroundImageUrl || slide.imageUrl : uploaded),
    allowStockPhoto,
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
  index: number,
  allowStockPhoto = false
): Promise<string> {
  if (index > 0) return '';

  const uploaded = [slide.backgroundImageUrl, slide.imageUrl].find((url) => isUserUploadedImageUrl(url));
  const candidate = (slide.backgroundImageUrl || slide.imageUrl || '').trim();
  const resolved = resolvePriorityPhoto({
    industry,
    uploadedUrl: uploaded,
    candidateUrl: uploaded || candidate,
    slotIndex: 0,
    allowStockPhoto,
  });
  if (resolved.mode === 'no_photo_template' || !resolved.url) return '';

  const embedded = await embedImageAsDataUrl(resolved.url);
  if (embedded) return embedded;
  return '';
}

export async function prepareRenderableSlides(
  slides: CardSlide[],
  industry?: string,
  allowStockPhoto = false
): Promise<CardSlide[]> {
  const deck = normalizeEditorialCardDeck(slides);
  const prepared: CardSlide[] = [];
  for (let i = 0; i < deck.length; i++) {
    const visual = await resolveRenderableSlideImage(deck[i], industry, i, allowStockPhoto);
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

function cleanLine(text: string): string {
  return (text || '').replace(/\s+/g, ' ').trim();
}

function looksLikeFragment(text: string): boolean {
  const clean = cleanLine(text);
  if (!clean) return true;
  if (clean.length <= 8 && !/[.!?다요죠]$/.test(clean)) return true;
  return /^(초진|맞춤|확인|진행|안내)\s/.test(clean) && clean.length <= 12;
}

function peelTrailingTitle(body: string): { body: string; nextTitle: string } | null {
  const match = body.match(/^(.*\S)\s+([가-힣A-Za-z0-9·]{2,12})$/);
  if (!match || match[1].length < 6) return null;
  return { body: match[1], nextTitle: match[2] };
}

function parsePipedBlocks(source: string): InfoBlock[] {
  const blocks: InfoBlock[] = [];
  const lines = (source || '')
    .split(/\n+/)
    .map((line) => line.replace(/^\s*(?:\d+[\.\)]\s*|[-–•]\s*)/, '').trim())
    .filter(Boolean);

  for (const line of lines) {
    if (line.includes('|')) {
      const parts = line.split('|').map((part) => cleanLine(part)).filter(Boolean);
      let cursor = 0;
      while (cursor < parts.length - 1) {
        const blockTitle = parts[cursor].slice(0, 18);
        let body = parts[cursor + 1];
        let nextTitle = '';
        if (cursor + 2 < parts.length) {
          const peeled = peelTrailingTitle(body);
          if (peeled) {
            body = peeled.body;
            nextTitle = peeled.nextTitle;
          }
        }
        if (blockTitle && body) blocks.push({ title: blockTitle, body });
        if (nextTitle) {
          parts[cursor + 1] = nextTitle;
          cursor += 1;
        } else {
          cursor += 2;
        }
      }
      continue;
    }

    const dashed = line.split(/\s+[—–-]\s+/);
    if (dashed.length >= 2 && dashed[0].length <= 18) {
      blocks.push({ title: cleanLine(dashed[0]), body: cleanLine(dashed.slice(1).join(' ')) });
    }
  }

  return blocks.filter((item) => item.title && item.body);
}

export function parseInfoBlocks(title: string, description: string): InfoBlock[] {
  const piped = parsePipedBlocks(`${description || ''}\n${title || ''}`);
  if (piped.length >= 2) return piped.slice(0, 3);
  if (piped.length === 1) {
    const sentences = (description || '')
      .split(/(?<=[.!?。]|다\.|요\.|니다\.)\s+|\n+/)
      .map((part) => cleanLine(part.replace(/\|/g, ' ')))
      .filter((part) => part.length >= 8 && !looksLikeFragment(part));
    if (sentences.length >= 2) {
      return [
        piped[0],
        ...sentences.slice(0, 2).map((sentence) => ({
          title: sentence.slice(0, 16),
          body: sentence,
        })),
      ].slice(0, 3);
    }
  }

  const sentences = (description || '')
    .split(/(?<=[.!?。]|다\.|요\.|니다\.)\s+|\n+/)
    .map((part) => cleanLine(part.replace(/\|/g, ' ')))
    .filter((part) => part.length >= 8 && !looksLikeFragment(part));

  if (sentences.length >= 2) {
    return sentences.slice(0, 3).map((sentence, idx) => ({
      title: idx === 0 ? cleanLine(title).slice(0, 18) || `안내 ${idx + 1}` : sentence.slice(0, 16),
      body: sentence,
    }));
  }

  const fallbackBody = cleanLine((description || title).replace(/\|/g, ' ')) || '방문 전에 확인할 내용을 순서대로 정리했습니다.';
  return [
    { title: cleanLine(title).slice(0, 18) || '핵심 안내', body: fallbackBody },
    { title: '확인할 점', body: cleanLine(title) ? `${cleanLine(title)} 관련 안내를 순서대로 확인하면 됩니다.` : '방문 전에 확인할 항목을 순서대로 보면 됩니다.' },
    { title: '다음 단계', body: '운영 시간과 위치는 마지막 안내 카드에서 확인하면 됩니다.' },
  ];
}

export function splitEditorialItems(title: string, description: string): string[] {
  return parseInfoBlocks(title, description).map((item) => item.body);
}

function clipGuideValue(value: string, maxLen = 64): string {
  const clean = (value || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen);
  const cut = Math.max(sliced.lastIndexOf(' '), sliced.lastIndexOf(','), sliced.lastIndexOf('·'));
  return (cut >= 18 ? sliced.slice(0, cut) : sliced).trim();
}

export function extractGuideRows(
  valueProposition?: string,
  evidence?: string,
  brandName?: string
): {
  hours: Array<{ label: string; value: string }>;
  location: string;
  reservation: string;
} {
  const source = `${valueProposition || ''} ${evidence || ''}`.replace(/\s+/g, ' ').trim();
  const sentences = source.split(/(?<=[.!?。]|다\.|요\.|니다\.)\s+/).map((s) => s.trim()).filter(Boolean);
  const hourHits = sentences.filter((sentence) => /영업|진료|운영|오픈|마감|휴무|평일|주말|토요일|일요일|야간|오전|오후/.test(sentence));
  const hours = (hourHits.length > 0 ? hourHits : ['프로필에 적힌 운영 시간만 안내합니다.']).slice(0, 2).map((value, idx) => ({
    label: idx === 0 ? '운영·진료' : `시간 ${idx + 1}`,
    value: clipGuideValue(value),
  }));
  const locationHit = sentences.find((sentence) => /위치|주소|찾아오|역 |로\d|길 |아산|서울|부산|대구|인천|광주|대전|울산/.test(sentence));
  const brandLocation = (brandName || '').match(/([가-힣]{2,}(?:점|동|구|시|군))/)?.[1] || '';
  const reservationHit = sentences.find((sentence) => /예약|문의|상담|전화|접수/.test(sentence));
  return {
    hours,
    location: locationHit ? clipGuideValue(locationHit) : brandLocation || '방문 전 위치 안내를 확인해 주세요.',
    reservation: reservationHit ? clipGuideValue(reservationHit) : '방문 전 예약·문의 방법을 확인해 주세요.',
  };
}

export function extractLocationMeta(brandName?: string, valueProposition?: string): string {
  const fromBrand = (brandName || '').match(/([가-힣]{2,}(?:점|동|구|시))/)?.[1];
  if (fromBrand) return fromBrand;
  const hit = `${valueProposition || ''}`.match(/([가-힣]{2,}(?:시|군|구|동))/);
  return hit?.[1] || '';
}
