import React from 'react';
import { ImageResponse } from '@vercel/og';
import fs from 'fs';
import path from 'path';
import type { CardSlide } from '../marketing/types';
import { resolveIndustryCta } from '../marketing/industryCta';
import { formatCoverHeadline } from './coverHeadline';
import { embedImageAsDataUrl, prepareRenderableSlides, resolveSlideEvidence } from './cardVisuals';
import { isUserUploadedImageUrl, photorealFallbackAt } from './sceneImageFallbacks';
import { dropDefaultExcludedSlides } from './cardDisplay';

// public/fonts/malgunbd.ttf 로드 (try-catch로 안전하게 로드 및 폴백 제공)
let fontData: ArrayBuffer | undefined;
try {
  const fontPath = path.join(process.cwd(), 'public', 'fonts', 'malgunbd.ttf');
  if (fs.existsSync(fontPath)) {
    const buffer = fs.readFileSync(fontPath);
    // Node.js Buffer를 ArrayBuffer로 정확히 변환하여 전달
    fontData = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
    console.log('[CARD GENERATOR] Malgun Gothic Bold font loaded successfully.');
  } else {
    console.warn(`[CARD GENERATOR] Custom font not found at ${fontPath}. Falling back to standard system fonts.`);
  }
} catch (err: any) {
  console.error(`[CARD GENERATOR] Error loading custom font: ${err.message}. Falling back to standard system fonts.`);
}

/**
 * card_slides 배열(4~5장)을 받아 1080x1350 고해상도 카드뉴스 PNG 버퍼 배열로 렌더링합니다.
 * 모든 슬라이드는 사진 배경을 반드시 포함하며, 마지막 장은 저장·방문·프로필 CTA로 닫습니다.
 */
export async function generateCardNewsImages(
  slides: CardSlide[],
  brandName: string,
  topic: string,
  theme: 'modern_dark' | 'clean_light' | 'emerald_pro' | 'warm_editorial' = 'modern_dark',
  industry?: string,
  valueProposition?: string
): Promise<Buffer[]> {
  void theme;
  const imageBuffers: Buffer[] = [];
  const renderSlides = await prepareRenderableSlides(dropDefaultExcludedSlides(slides), industry);
  const cta = resolveIndustryCta(industry);

  for (let i = 0; i < renderSlides.length; i++) {
    const slide = renderSlides[i];
    const isFirst = i === 0;
    const isLast = i === renderSlides.length - 1;
    const userPhoto = isUserUploadedImageUrl(slide.imageUrl) || isUserUploadedImageUrl(slide.backgroundImageUrl);
    const coverHeadline = formatCoverHeadline(slide.title || topic);
    const evidence = resolveSlideEvidence(slide.evidence, valueProposition, industry);

    let backgroundUrl = slide.backgroundImageUrl || slide.imageUrl || '';
    if (!backgroundUrl) {
      throw new Error(`Slide ${i + 1} has no visual background.`);
    }

    const slideJsx = renderMagazineCard({
      backgroundUrl,
      brandName,
      title: isFirst ? coverHeadline.text : slide.title,
      description: slide.description || slide.title,
      evidence,
      isCover: isFirst,
      isLast,
      userPhoto,
      ctaTitle: cta.title,
      ctaButton: cta.button,
    });

    const responseOptions: any = {
      width: 1080,
      height: 1350,
    };

    if (fontData) {
      responseOptions.fonts = [
        {
          name: 'MalgunGothicBold',
          data: fontData,
          weight: 700,
          style: 'normal',
        },
      ];
    }

    try {
      const imageResponse = new ImageResponse(slideJsx, responseOptions);
      const arrayBuffer = await imageResponse.arrayBuffer();
      imageBuffers.push(Buffer.from(arrayBuffer));
    } catch (err: any) {
      console.warn(`[CARD GENERATOR] Slide ${i + 1} render failed, retrying fallback visual:`, err?.message || err);
      const fallback = await embedImageAsDataUrl(photorealFallbackAt(industry, i + 1));
      if (!fallback) {
        throw new Error(`Slide ${i + 1} visual retry failed.`);
      }
      const retryJsx = renderMagazineCard({
        backgroundUrl: fallback,
        brandName,
        title: isFirst ? coverHeadline.text : slide.title,
        description: slide.description || slide.title,
        evidence,
        isCover: isFirst,
        isLast,
        userPhoto: false,
        ctaTitle: cta.title,
        ctaButton: cta.button,
      });
      const retryResponse = new ImageResponse(retryJsx, responseOptions);
      imageBuffers.push(Buffer.from(await retryResponse.arrayBuffer()));
    }
  }

  return imageBuffers;
}

function renderMagazineCard(params: {
  backgroundUrl: string;
  brandName: string;
  title: string;
  description: string;
  evidence?: string;
  isCover?: boolean;
  isLast?: boolean;
  userPhoto?: boolean;
  ctaTitle?: string;
  ctaButton?: string;
}): React.JSX.Element {
  const { backgroundUrl, brandName, title, description, evidence, isCover, isLast, userPhoto, ctaTitle, ctaButton } = params;
  const titleLines = isCover ? formatCoverHeadline(title).lines : [title];
  return (
    <div
      style={{
        height: '100%',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',
        position: 'relative',
        overflow: 'hidden',
        background: '#090d16',
        backgroundImage: `url(${backgroundUrl})`,
        backgroundSize: 'cover',
        backgroundPosition: userPhoto ? 'center center' : 'center 72%',
        fontFamily: fontData ? 'MalgunGothicBold' : 'sans-serif',
      }}
    >
      <img
        src={backgroundUrl}
        width={1080}
        height={1350}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: 1080,
          height: 1350,
          objectFit: 'cover',
          objectPosition: userPhoto ? 'center center' : 'center 72%',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: isLast ? '62%' : '55%',
          background: 'linear-gradient(to top, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.45) 60%, transparent 100%)',
        }}
      />
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          zIndex: 10,
          padding: '0 70px 80px',
          width: '100%',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignSelf: 'flex-start',
            backgroundColor: '#FFD600',
            color: '#111111',
            fontSize: '26px',
            fontWeight: 'bold',
            padding: '10px 22px',
            borderRadius: '999px',
            marginBottom: '22px',
          }}
        >
          {brandName}
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            marginBottom: '16px',
          }}
        >
          {titleLines.map((line, lineIdx) => (
            <div
              key={`mag-title-${lineIdx}`}
              style={{
                display: 'flex',
                fontSize: isCover ? '52px' : '56px',
                fontWeight: 'bold',
                color: '#ffffff',
                lineHeight: 1.25,
                wordBreak: 'keep-all',
              }}
            >
              {line}
            </div>
          ))}
        </div>
        <div
          style={{
            fontSize: '30px',
            color: 'rgba(255,255,255,0.88)',
            lineHeight: 1.45,
            wordBreak: 'keep-all',
            marginBottom: evidence ? '14px' : isLast ? '22px' : '0px',
          }}
        >
          {description}
        </div>
        {evidence ? (
          <div
            style={{
              display: 'flex',
              fontSize: '24px',
              color: '#FFD600',
              lineHeight: 1.4,
              wordBreak: 'keep-all',
              marginBottom: isLast ? '22px' : '0px',
            }}
          >
            {evidence}
          </div>
        ) : null}
        {isLast ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              width: '100%',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                backgroundColor: '#FFD600',
                color: '#111111',
                fontSize: '30px',
                fontWeight: 'bold',
                padding: '18px 24px',
                borderRadius: '16px',
                marginBottom: '14px',
              }}
            >
              {ctaButton || '방문 안내 보기 →'}
            </div>
            <div
              style={{
                display: 'flex',
                fontSize: '24px',
                color: 'rgba(255,255,255,0.9)',
                lineHeight: 1.4,
              }}
            >
              {`저장해 두고, ${ctaTitle || '프로필 링크'}에서 바로 확인하세요`}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export type { CardSlide };
