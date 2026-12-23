import { GoogleGenAI, Type } from '@google/genai';

/**
 * 업종 중립 사진 Vision 추출.
 * 상호·메뉴·업종 예시를 넣지 않고, 프로필 업종 컨텍스트와 사진에 실제로 보이는 요소만 구조화합니다.
 */

export interface PhotoVisionImageFacts {
  index: number;
  subjectType: string;
  facts: string[];
  pricesOrRates: string[];
  uncertain: string[];
}

export interface PhotoVisionAnalysis {
  images: PhotoVisionImageFacts[];
  subjectType: string;
  facts: string[];
  pricesOrRates: string[];
  uncertain: string[];
}

const PhotoVisionGeminiSchema = {
  type: Type.OBJECT,
  properties: {
    images: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          index: { type: Type.INTEGER, description: '1부터 시작하는 사진 순번' },
          subjectType: { type: Type.STRING, description: '사진의 주된 피사체 유형. 보이는 대상만.' },
          facts: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '사진에서 직접 확인되는 시각 사실만',
          },
          pricesOrRates: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '사진에 숫자·단위와 함께 읽히는 가격·요율·조건만. 없으면 빈 배열',
          },
          uncertain: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '흐리거나 추정만 가능한 항목. 본문 반영 보류 대상',
          },
        },
        required: ['index', 'subjectType', 'facts', 'pricesOrRates', 'uncertain'],
      },
    },
  },
  required: ['images'],
};

function asBool(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') return value.trim().toLowerCase() === 'true';
  return false;
}

function uniqueStrings(values: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    const v = (raw || '').replace(/\s+/g, ' ').trim();
    if (!v) continue;
    const key = v.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(v);
  }
  return out;
}

function emptyAnalysis(): PhotoVisionAnalysis {
  return { images: [], subjectType: '', facts: [], pricesOrRates: [], uncertain: [] };
}

function mergeAnalysis(images: PhotoVisionImageFacts[]): PhotoVisionAnalysis {
  return {
    images,
    subjectType: uniqueStrings(images.map((img) => img.subjectType)).join(', '),
    facts: uniqueStrings(images.flatMap((img) => img.facts)),
    pricesOrRates: uniqueStrings(images.flatMap((img) => img.pricesOrRates)),
    uncertain: uniqueStrings(images.flatMap((img) => img.uncertain)),
  };
}

async function fetchImageInline(url: string): Promise<{ mimeType: string; data: string } | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const mimeType = (res.headers.get('content-type') || 'image/jpeg').split(';')[0].trim() || 'image/jpeg';
    if (!/^image\//i.test(mimeType)) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength < 32) return null;
    return { mimeType, data: buf.toString('base64') };
  } catch (err: any) {
    console.warn('[PHOTO VISION] Failed to fetch image:', err?.message || err);
    return null;
  }
}

function normalizeImageFacts(raw: any, fallbackIndex: number): PhotoVisionImageFacts {
  return {
    index: Number(raw?.index) > 0 ? Number(raw.index) : fallbackIndex,
    subjectType: String(raw?.subjectType || '').trim(),
    facts: uniqueStrings(Array.isArray(raw?.facts) ? raw.facts.map(String) : []),
    pricesOrRates: uniqueStrings(Array.isArray(raw?.pricesOrRates) ? raw.pricesOrRates.map(String) : []),
    uncertain: uniqueStrings(Array.isArray(raw?.uncertain) ? raw.uncertain.map(String) : []),
  };
}

/**
 * 업로드 사진을 업종 중립으로 분석합니다.
 * 사진에 없는 효능·보장·가격·조건은 만들지 않고, 불확실하면 uncertain에만 넣습니다.
 */
export async function analyzeUploadedPhotos(params: {
  imageUrls: string[];
  industry: string;
}): Promise<PhotoVisionAnalysis> {
  const imageUrls = (params.imageUrls || []).map((u) => (u || '').trim()).filter(Boolean).slice(0, 5);
  if (imageUrls.length === 0) return emptyAnalysis();

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn('[PHOTO VISION] GEMINI_API_KEY missing. Skipping photo analysis.');
    return emptyAnalysis();
  }

  const inlines: Array<{ mimeType: string; data: string; index: number }> = [];
  for (let i = 0; i < imageUrls.length; i++) {
    const inline = await fetchImageInline(imageUrls[i]);
    if (inline) inlines.push({ ...inline, index: i + 1 });
  }
  if (inlines.length === 0) return emptyAnalysis();

  const industry = (params.industry || '').trim() || '(업종 미입력)';
  const prompt = `You extract only visually verifiable facts from user-uploaded photos.
Profile industry context (use only as a hint for naming visible objects, never to invent unseen claims): ${industry}

Return JSON matching the schema. One images[] item per attached photo, in the same order.

Hard rules:
- Describe only what is actually visible in each photo.
- Do NOT invent efficacy, guarantees, prices, rates, discounts, medical/legal/financial outcomes, or terms that are not readable in the photo.
- If a price, rate, or condition is blurry, partial, or inferred, put it in uncertain and leave pricesOrRates empty for that item.
- If the subject is unclear, set subjectType to a cautious visible label and add the doubt to uncertain.
- facts must be short observational statements. No marketing language. No brand slogans.
- Do not assume a specific business name, menu, treatment, listing, or product unless the text is clearly readable in the photo.
- Korean output is allowed for facts/uncertain strings.`;

  const parts: any[] = [{ text: prompt }];
  for (const item of inlines) {
    parts.push({ text: `Photo ${item.index}` });
    parts.push({ inlineData: { mimeType: item.mimeType, data: item.data } });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: [{ role: 'user', parts }],
      config: {
        responseMimeType: 'application/json',
        responseSchema: PhotoVisionGeminiSchema,
        temperature: 0.1,
        maxOutputTokens: 4096,
      },
    });

    const text = (response.text || '').trim();
    if (!text) return emptyAnalysis();
    const parsed = JSON.parse(text);
    const rawImages = Array.isArray(parsed?.images) ? parsed.images : [];
    const images = inlines.map((item, idx) => normalizeImageFacts(rawImages[idx] || rawImages.find((r: any) => Number(r?.index) === item.index), item.index));
    return mergeAnalysis(images);
  } catch (err: any) {
    console.warn('[PHOTO VISION] Analysis failed, continuing without photo facts:', err?.message || err);
    return emptyAnalysis();
  }
}

export interface BackgroundVisualInspection {
  prominentSignage: boolean;
  readableText: boolean;
  subjectType: string;
  facts: string[];
}

const EMPTY_BACKGROUND_INSPECTION: BackgroundVisualInspection = {
  prominentSignage: false,
  readableText: false,
  subjectType: '',
  facts: [],
};

/**
 * 카드뉴스/숏폼 배경 컷에서 간판·상호·로고·읽히는 글자가 크게 잡혔는지 검사합니다.
 * 분석 실패 시 생성을 막지 않도록 간판 없음으로 두고, 호출 측 크롭·폴백이 이어서 동작합니다.
 */
export async function inspectBackgroundVisual(source: {
  url?: string;
  buffer?: Buffer;
  mimeType?: string;
}): Promise<BackgroundVisualInspection> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return EMPTY_BACKGROUND_INSPECTION;

  let inline: { mimeType: string; data: string } | null = null;
  if (source.buffer && source.buffer.byteLength >= 32) {
    inline = {
      mimeType: source.mimeType || 'image/jpeg',
      data: source.buffer.toString('base64'),
    };
  } else if ((source.url || '').trim()) {
    inline = await fetchImageInline(source.url!.trim());
  }
  if (!inline) return EMPTY_BACKGROUND_INSPECTION;

  const prompt = `Inspect this background photo for local-business card news.
Return ONLY JSON:
{"prominentSignage":false,"readableText":false,"subjectType":"...","facts":["..."]}

Rules:
- prominentSignage is true if a shop sign, fascia, neon name, storefront name, logo, menu board, or brand mark is clearly visible and large enough to read or identify a business.
- readableText is true if any letters, Korean/English words, prices, or logos can be read.
- subjectType is a short visible label of the main object or interior detail actually shown.
- facts are short observational statements of what is actually visible. No marketing language.
- Do not guess a business name unless the text is clearly readable.`;

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: [
        {
          role: 'user',
          parts: [{ text: prompt }, { inlineData: { mimeType: inline.mimeType, data: inline.data } }],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        temperature: 0.1,
        maxOutputTokens: 512,
      },
    });
    const text = (response.text || '').trim();
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return EMPTY_BACKGROUND_INSPECTION;
    const parsed = JSON.parse(jsonMatch[0]);
    return {
      prominentSignage: asBool(parsed?.prominentSignage),
      readableText: asBool(parsed?.readableText),
      subjectType: String(parsed?.subjectType || '').trim(),
      facts: uniqueStrings(Array.isArray(parsed?.facts) ? parsed.facts.map(String) : []),
    };
  } catch (err: any) {
    console.warn('[PHOTO VISION] Background inspection failed:', err?.message || err);
    return EMPTY_BACKGROUND_INSPECTION;
  }
}

export function formatPhotoVisionForPrompt(analysis: PhotoVisionAnalysis | null | undefined): string {
  if (!analysis || analysis.images.length === 0) {
    return '(업로드 사진 분석 결과 없음)';
  }
  return JSON.stringify(
    {
      subjectType: analysis.subjectType,
      facts: analysis.facts,
      pricesOrRates: analysis.pricesOrRates,
      uncertain: analysis.uncertain,
      images: analysis.images,
    },
    null,
    2
  );
}
