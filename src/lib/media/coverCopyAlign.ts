import { GoogleGenAI } from '@google/genai';
import { clampCoverTitle } from './coverHeadline';
import { inspectBackgroundVisual } from './photoVision';
import type { CardSlide, ShortScript } from '../marketing/types';

/**
 * 1번 배경 컷의 실제 장면과 표지·훅이 어긋나면, 보이는 맥락에 맞춰 짧게 다시 맞춥니다.
 */
export async function alignCoverCopyToBackground(params: {
  slides: CardSlide[];
  shortScript?: ShortScript | null;
  topic: string;
  industry: string;
  brandName: string;
}): Promise<{ slides: CardSlide[]; shortScript?: ShortScript | null }> {
  const { slides, shortScript, topic, industry, brandName } = params;
  if (!slides.length) return { slides, shortScript };

  const firstBg = (slides[0].backgroundImageUrl || slides[0].imageUrl || '').trim();
  if (!firstBg || firstBg.startsWith('data:')) {
    return { slides, shortScript };
  }

  const inspection = await inspectBackgroundVisual({ url: firstBg });
  if (!inspection.subjectType && inspection.facts.length === 0) {
    return { slides, shortScript };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return { slides, shortScript };

  const currentCover = slides[0].title || '';
  const currentHooks = shortScript?.hook_variants || [];
  const firstScene = shortScript?.scenes?.[0];

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: `You align Korean card-news cover copy with the actual first background photo.
Brand: ${brandName}
Industry: ${industry}
Topic: ${topic}

Visible background:
- subjectType: ${inspection.subjectType}
- facts: ${JSON.stringify(inspection.facts)}

Current copy:
- coverTitle: ${currentCover}
- coverDescription: ${slides[0].description || ''}
- hook_variants: ${JSON.stringify(currentHooks)}
- firstSceneVisual: ${firstScene?.visual || ''}
- firstSceneSubtitle: ${firstScene?.subtitle || ''}

Return ONLY JSON:
{"aligned":true,"coverTitle":"...","hookVariants":["...","...","..."],"firstSceneVisual":"...","firstSceneSubtitle":"..."}

Rules:
- aligned is true only if coverTitle and every hook already match the visible scene.
- If the hook talks about a scene that is not visible in the photo, aligned must be false and rewrite copy to the visible scene.
- Keep the marketing topic, but describe only what the photo can show: product, hands, table, interior detail, laptop on a table if those objects are visible.
- Do not mention another shop name, signboard text, or logo.
- coverTitle: colloquial Korean, max 22 characters including spaces.
- hookVariants: 3 short spoken Korean lines, matching the photo.
- firstSceneVisual: one photographable shot matching the photo, no storefront sign.
- If already aligned, return the current strings unchanged.`,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.3,
        maxOutputTokens: 700,
      },
    });

    const text = (response.text || '').trim();
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return { slides, shortScript };
    const parsed = JSON.parse(jsonMatch[0]);
    if (parsed?.aligned) return { slides, shortScript };

    const nextSlides = slides.map((slide, idx) => {
      if (idx !== 0) return slide;
      const coverTitle = clampCoverTitle(String(parsed?.coverTitle || slide.title || topic));
      return { ...slide, title: coverTitle || slide.title };
    });

    let nextScript = shortScript;
    if (shortScript) {
      const hooks = Array.isArray(parsed?.hookVariants)
        ? parsed.hookVariants.map((h: unknown) => String(h || '').trim()).filter(Boolean).slice(0, 3)
        : [];
      const scenes = [...(shortScript.scenes || [])];
      if (scenes[0]) {
        scenes[0] = {
          ...scenes[0],
          visual: String(parsed?.firstSceneVisual || scenes[0].visual || '').trim() || scenes[0].visual,
          subtitle: String(parsed?.firstSceneSubtitle || scenes[0].subtitle || '').trim() || scenes[0].subtitle,
        };
      }
      nextScript = {
        ...shortScript,
        hook_variants: hooks.length === 3 ? hooks : shortScript.hook_variants,
        scenes,
      };
    }

    return { slides: nextSlides, shortScript: nextScript };
  } catch (err: any) {
    console.warn('[COVER COPY ALIGN] Failed, keeping original copy:', err?.message || err);
    return { slides, shortScript };
  }
}
