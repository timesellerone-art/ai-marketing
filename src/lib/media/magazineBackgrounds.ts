import { GoogleGenAI } from '@google/genai';
import { supabaseAdmin } from '../supabase/admin';
import type { CardSlide } from '../marketing/types';
import { inspectBackgroundVisual } from './photoVision';
import { isUserUploadedImageUrl } from './sceneImageFallbacks';
import { normalizeGenre, resolvePriorityPhoto } from './genreMediaGuard';

/**
 * 카드뉴스 슬라이드별 글자 없는 실사 영어 프롬프트를 만들고
 * Imagen으로 1:1 배경을 생성한 뒤 Storage URL을 반환합니다.
 * 실패 시 해당 슬라이드는 backgroundImageUrl 없이 두어 심플 정보형으로 폴백합니다.
 */
export async function attachAiMagazineBackgrounds(params: {
  workspaceId: string;
  postId: string;
  slides: CardSlide[];
  brandName: string;
  industry: string;
  valueProposition: string;
  topic: string;
}): Promise<CardSlide[]> {
  const { workspaceId, postId, slides, brandName, industry, valueProposition, topic } = params;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn('[MAGAZINE BG] GEMINI_API_KEY missing. Falling back to simple cards.');
    return slides;
  }

  const ai = new GoogleGenAI({ apiKey });
  let prompts: string[] = [];

  try {
    prompts = await generateEnglishPhotoPrompts(ai, {
      slides,
      brandName,
      industry,
      valueProposition,
      topic,
    });
  } catch (err: any) {
    console.warn('[MAGAZINE BG] Prompt generation failed, using deterministic English fallbacks:', err?.message || err);
    prompts = slides.map((s, i) => buildFallbackPrompt(industry, s.title, topic, i));
  }

  const nextSlides: CardSlide[] = [];
  for (let i = 0; i < slides.length; i++) {
    const slide = slides[i];
    const existingUserUrl = [slide.backgroundImageUrl, slide.imageUrl].find((url) => isUserUploadedImageUrl(url));
    if (existingUserUrl && i === 0) {
      nextSlides.push({ ...slide, imageUrl: existingUserUrl, backgroundImageUrl: existingUserUrl });
      continue;
    }

    if (i > 0) {
      nextSlides.push({ ...slide, imageUrl: undefined, backgroundImageUrl: undefined });
      continue;
    }

    const prompt = prompts[i] || buildFallbackPrompt(industry, slide.title, topic, i);
    const fallbackUrl = resolvePriorityPhoto({ industry, slotIndex: 0, allowStockPhoto: false }).url;
    try {
      const buffer = await generateSignageSafeSquare(ai, prompt, slide.title, topic);
      if (!buffer) {
        nextSlides.push({
          ...slide,
          backgroundImageUrl: fallbackUrl,
        });
        continue;
      }
      const url = await uploadMagazineBackground(workspaceId, postId, i, buffer);
      nextSlides.push({ ...slide, backgroundImageUrl: url });
    } catch (err: any) {
      console.warn(`[MAGAZINE BG] Slide ${i + 1} imagen failed, simple fallback:`, err?.message || err);
      nextSlides.push({
        ...slide,
        backgroundImageUrl: fallbackUrl,
      });
    }
  }

  return nextSlides;
}

/** 숏폼 전용: Imagen 실사 배경을 data URL 배열로 반환 (실패 슬라이드는 빈 문자열) */
export async function generatePhotorealDataUrls(params: {
  slides: { title: string; description?: string }[];
  brandName: string;
  industry: string;
  valueProposition?: string;
  topic: string;
}): Promise<string[]> {
  const { slides, brandName, industry, valueProposition = '', topic } = params;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return slides.map(() => '');

  const ai = new GoogleGenAI({ apiKey });
  const cardSlides = slides.map((s, i) => ({
    slide_number: i + 1,
    title: s.title || topic,
    description: s.description || '',
  }));

  let prompts: string[] = [];
  try {
    prompts = await generateEnglishPhotoPrompts(ai, {
      slides: cardSlides,
      brandName,
      industry,
      valueProposition,
      topic,
    });
  } catch {
    prompts = cardSlides.map((s, i) => buildFallbackPrompt(industry, s.title, topic, i));
  }

  const urls: string[] = [];
  for (let i = 0; i < cardSlides.length; i++) {
    try {
      const prompt = prompts[i] || buildFallbackPrompt(industry, cardSlides[i].title, topic, i);
      const buffer = await generateSignageSafeSquare(ai, prompt, cardSlides[i].title, topic);
      urls.push(buffer ? `data:image/jpeg;base64,${buffer.toString('base64')}` : '');
    } catch (err: any) {
      console.warn(`[PHOTOREAL] Scene ${i + 1} failed:`, err?.message || err);
      urls.push('');
    }
  }
  return urls;
}

async function generateEnglishPhotoPrompts(
  ai: GoogleGenAI,
  ctx: {
    slides: CardSlide[];
    brandName: string;
    industry: string;
    valueProposition: string;
    topic: string;
  }
): Promise<string[]> {
  const slideLines = ctx.slides
    .map((s, i) => `${i + 1}. title: ${stripIdentityKeywords(s.title, ctx.brandName)} | description: ${stripIdentityKeywords(s.description || '', ctx.brandName)}`)
    .join('\n');

  const prompt = `You convert Korean marketing slide titles into English photorealistic photography prompts with modern Korean local context.
Industry context: ${stripIdentityKeywords(ctx.industry, ctx.brandName)}
Topic context: ${stripIdentityKeywords(ctx.topic, ctx.brandName)}

Slides:
${slideLines}

Rules:
- Return ONLY a JSON array of strings, one prompt per slide, same order, same length as slides.
- Each prompt must be English only. Do not include brand names, neighborhood names, city names, romanized place names, or any Korean/Hangul characters.
- Each prompt must describe a real-world editorial photograph matching the industry context and that slide's meaning.
- Use only indoor, object, detail, or empathy scenes such as a consultation room, stretching or rehab exercise, a warmly lit table, plants and wood interior, or a notebook and pen.
- Never depict a dental chair, operating room, surgical lights, scrubs or surgical staff, syringes, injections, or an emergency room.
- Never a building exterior, shop entrance, street view, facade, storefront, alley, or commercial sign.
- Every prompt MUST include exactly: Korean person in their 30s, East Asian Korean appearance, modern Korean apartment or office context, Korean Won currency if needed, no US dollars, warm natural daylight photography, full color, bright daylight, photorealistic editorial photography, no grayscale, no black and white, no 3D render, no CGI, no architectural visualization, no text, no letters, no signboard, no shop sign, no fascia, no logo, no brand mark, no readable menu, no store name
- No Caucasian or Western-looking people. No desaturated or monochrome images. No miniature/3D buildings.
- No people with readable clothing logos. No UI, no typography, no Korean or English words in the scene. No US dollar bills.
- Square 1:1 composition, cinematic but natural, high detail. One prompt per slide including the last CTA/ending slide.`;

  const response = await ai.models.generateContent({
    model: 'gemini-3.5-flash-lite',
    contents: prompt,
    config: {
      temperature: 0.4,
      maxOutputTokens: 2048,
    },
  });

  const text = (response.text || '').trim();
  const jsonMatch = text.match(/\[[\s\S]*\]/);
  if (!jsonMatch) {
    throw new Error('Prompt JSON array not found');
  }
  const parsed = JSON.parse(jsonMatch[0]);
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error('Empty prompt array');
  }
  return ctx.slides.map((slide, i) => {
    const p = String(parsed[i] || parsed[0] || '');
    const scene = stripIdentityKeywords(`${slide.title || ''} ${slide.description || ''}`, ctx.brandName);
    return ensureNoTextClause(`${stripIdentityKeywords(p, ctx.brandName)}. Scene mood: ${scene || 'interior detail'}.`);
  });
}

function stripIdentityKeywords(text: string, brandName?: string): string {
  let next = String(text || '');
  const brand = (brandName || '').trim();
  if (brand) next = next.split(brand).join(' ');
  next = next.replace(/[가-힣]+/g, ' ');
  next = next.replace(/\b(asan|baebang|cheonan|seoul|busan|incheon|daegu|daejeon|gwangju|ulsan|sejong|suwon|gangnam|hongdae|itaewon)\b/gi, ' ');
  next = next.replace(/\b(storefront|facade|exterior|street|entrance|alley|signboard|signage|logo|shopfront|building)\b/gi, ' ');
  return next.replace(/\s+/g, ' ').trim();
}

const KOREAN_PHOTOREAL_CLAUSE =
  'Korean person in their 30s, East Asian Korean appearance, modern Korean apartment or office context, Korean Won currency if needed, no US dollars, warm natural daylight photography, full color, bright daylight, photorealistic editorial photography, no grayscale, no black and white, no 3D render, no CGI, no architectural visualization, no text, no letters, no signboard, no shop sign, no fascia, no logo, no brand mark, no readable menu, no store name, no storefront exterior, no building exterior, no street view, no store entrance, close-up or tabletop framing';

const CLOSEUP_RETRY_CLAUSE =
  'tight close-up of the product, hands, cup, device, or tabletop only, crop out walls, windows, storefronts, signs, menus, logos, and any readable text';

function ensureNoTextClause(prompt: string): string {
  const clean = prompt.replace(/^["']|["']$/g, '').trim();
  const hasKoreanPerson = /Korean person/i.test(clean);
  const hasColor = /full color/i.test(clean) && /bright daylight/i.test(clean);
  const hasNoGray = /no grayscale/i.test(clean) && /no 3D render/i.test(clean);
  const hasNoUsd = /no US dollars/i.test(clean);
  const hasNoSign = /no signboard/i.test(clean) && /no logo/i.test(clean);
  if (hasKoreanPerson && hasColor && hasNoGray && hasNoUsd && hasNoSign) return clean;
  return `${clean}. ${KOREAN_PHOTOREAL_CLAUSE}`;
}

const CLINIC_SLOT_SCENES = [
  'a calm consultation room with warm wood furniture, plants, and two chairs facing each other, no medical equipment',
  'an indoor stretching or rehab exercise on a mat, casual athletic clothes, no clinic chair and no surgical setting',
  'a calm rehab consultation desk with a notebook and chair, no living room, no sofa, no hospital corridor',
  'a close-up of a notebook and pen on a wooden table, no readable text and no medical tools',
];

function buildFallbackPrompt(industry: string, title: string, topic: string, slideIndex = 0): string {
  const industryLabel = stripIdentityKeywords(industry, '') || 'local business';
  if (normalizeGenre(industry) === 'medical_rehab') {
    const scene = CLINIC_SLOT_SCENES[slideIndex % CLINIC_SLOT_SCENES.length];
    return `${KOREAN_PHOTOREAL_CLAUSE}, ${scene} for a ${industryLabel}, square 1:1, no watermark, no Caucasian people, no dental chair, no operating room, no surgical lights, no scrubs, no syringe, no emergency room`;
  }
  return `${KOREAN_PHOTOREAL_CLAUSE}, indoor object or empathy scene such as a monitor desk, a consultation table, or a warmly lit table for a ${industryLabel}, square 1:1, no watermark, no Caucasian people`;
}

async function generateSignageSafeSquare(
  ai: GoogleGenAI,
  prompt: string,
  title: string,
  topic: string
): Promise<Buffer | null> {
  const first = await generateImagenSquare(ai, ensureNoTextClause(prompt));
  if (first && !(await bufferHasBrandCollision(first))) {
    return first;
  }
  if (first) {
    console.warn('[MAGAZINE BG] Prominent signage detected, retrying close-up framing.');
  }

  const retryPrompt = ensureNoTextClause(
    `${prompt}. ${CLOSEUP_RETRY_CLAUSE}. Scene: ${stripIdentityKeywords(title || topic) || 'indoor detail'}`
  );
  const retry = await generateImagenSquare(ai, retryPrompt);
  if (retry && !(await bufferHasBrandCollision(retry))) {
    return retry;
  }
  if (retry) {
    console.warn('[MAGAZINE BG] Signage still visible after retry, dropping generated cut.');
  }
  return null;
}

async function bufferHasBrandCollision(buffer: Buffer): Promise<boolean> {
  const mimeType = buffer[0] === 0x89 && buffer[1] === 0x50 ? 'image/png' : 'image/jpeg';
  const inspection = await inspectBackgroundVisual({ buffer, mimeType });
  return inspection.prominentSignage || inspection.readableText;
}

/**
 * Gemini Developer API 키로는 Vertex 전용 `generateImages`(Imagen 3)를 쓸 수 없습니다.
 * 이미지 생성은 generateContent + IMAGE modality (Nano Banana / Flash Image)로 수행합니다.
 */
async function generateImagenSquare(ai: GoogleGenAI, prompt: string): Promise<Buffer | null> {
  const models = [
    'gemini-3.1-flash-image',
    'gemini-2.5-flash-image',
    'gemini-nano-banana-2.1',
  ];

  for (const model of models) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          responseModalities: ['TEXT', 'IMAGE'],
          imageConfig: { aspectRatio: '1:1' },
        } as any,
      });

      const parts = response.candidates?.[0]?.content?.parts || [];
      for (const part of parts as any[]) {
        const b64 = part?.inlineData?.data || part?.inline_data?.data;
        if (typeof b64 === 'string' && b64.length > 0) {
          return Buffer.from(b64, 'base64');
        }
      }
    } catch (err: any) {
      console.warn(`[PHOTOREAL] ${model} failed:`, err?.message || err);
    }
  }

  return null;
}

async function uploadMagazineBackground(
  workspaceId: string,
  postId: string,
  index: number,
  buffer: Buffer
): Promise<string> {
  const storagePath = `${workspaceId}/${postId}/magazine-bg-${index + 1}.jpg`;
  const { error: uploadError } = await supabaseAdmin.storage
    .from('card-news')
    .upload(storagePath, buffer, {
      contentType: 'image/jpeg',
      cacheControl: '3600',
      upsert: true,
    });
  if (uploadError) {
    throw new Error(uploadError.message);
  }
  const { data } = supabaseAdmin.storage.from('card-news').getPublicUrl(storagePath);
  if (!data?.publicUrl) {
    throw new Error('Failed to get magazine background public URL');
  }
  return data.publicUrl;
}
