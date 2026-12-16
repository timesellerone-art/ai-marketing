import { GoogleGenAI } from '@google/genai';
import { supabaseAdmin } from '../supabase/admin';
import type { CardSlide } from '../marketing/types';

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
    prompts = slides.map((s) => buildFallbackPrompt(industry, s.title, topic));
  }

  const nextSlides: CardSlide[] = [];
  for (let i = 0; i < slides.length; i++) {
    const slide = slides[i];
    const prompt = prompts[i] || buildFallbackPrompt(industry, slide.title, topic);
    try {
      const buffer = await generateImagenSquare(ai, prompt);
      if (!buffer) {
        nextSlides.push(slide);
        continue;
      }
      const url = await uploadMagazineBackground(workspaceId, postId, i, buffer);
      nextSlides.push({ ...slide, backgroundImageUrl: url });
    } catch (err: any) {
      console.warn(`[MAGAZINE BG] Slide ${i + 1} imagen failed, simple fallback:`, err?.message || err);
      nextSlides.push(slide);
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
    prompts = cardSlides.map((s) => buildFallbackPrompt(industry, s.title, topic));
  }

  const urls: string[] = [];
  for (let i = 0; i < cardSlides.length; i++) {
    try {
      const prompt = prompts[i] || buildFallbackPrompt(industry, cardSlides[i].title, topic);
      const buffer = await generateImagenSquare(ai, prompt);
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
    .map((s, i) => `${i + 1}. title: ${s.title} | description: ${s.description}`)
    .join('\n');

  const prompt = `You convert Korean marketing slide titles into English photorealistic photography prompts with modern Korean local context.
Brand: ${ctx.brandName}
Industry: ${ctx.industry}
Value proposition: ${ctx.valueProposition}
Topic: ${ctx.topic}

Slides:
${slideLines}

Rules:
- Return ONLY a JSON array of strings, one prompt per slide, same order, same length as slides.
- Each prompt must describe a real-world editorial photograph matching the Korean industry and that slide's meaning.
- Every prompt MUST include exactly: Korean person in their 30s, East Asian Korean appearance, modern Korean apartment or office context, Korean Won currency if needed, no US dollars, warm natural daylight photography, full color, bright daylight, photorealistic editorial photography, no grayscale, no black and white, no 3D render, no CGI, no architectural visualization, no text, no letters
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
  return ctx.slides.map((_, i) => {
    const p = String(parsed[i] || parsed[0] || '');
    return ensureNoTextClause(p);
  });
}

const KOREAN_PHOTOREAL_CLAUSE =
  'Korean person in their 30s, East Asian Korean appearance, modern Korean apartment or office context, Korean Won currency if needed, no US dollars, warm natural daylight photography, full color, bright daylight, photorealistic editorial photography, no grayscale, no black and white, no 3D render, no CGI, no architectural visualization, no text, no letters';

function ensureNoTextClause(prompt: string): string {
  const clean = prompt.replace(/^["']|["']$/g, '').trim();
  const hasKoreanPerson = /Korean person/i.test(clean);
  const hasColor = /full color/i.test(clean) && /bright daylight/i.test(clean);
  const hasNoGray = /no grayscale/i.test(clean) && /no 3D render/i.test(clean);
  const hasNoUsd = /no US dollars/i.test(clean);
  if (hasKoreanPerson && hasColor && hasNoGray && hasNoUsd) return clean;
  return `${clean}. ${KOREAN_PHOTOREAL_CLAUSE}`;
}

function buildFallbackPrompt(industry: string, title: string, topic: string): string {
  return `${KOREAN_PHOTOREAL_CLAUSE}, Korean ${industry || 'local business'} scene inspired by "${title || topic}", square 1:1, no watermark, no Caucasian people`;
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
