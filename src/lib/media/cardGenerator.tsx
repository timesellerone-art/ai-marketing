import React from 'react';
import { ImageResponse } from '@vercel/og';
import fs from 'fs';
import path from 'path';
import type { CardSlide } from '../marketing/types';
import { resolveIndustryCta } from '../marketing/industryCta';
import { formatCoverHeadline } from './coverHeadline';
import {
  extractGuideRows,
  prepareRenderableSlides,
  resolveSlideEvidence,
  splitEditorialItems,
} from './cardVisuals';
import { isUserUploadedImageUrl } from './sceneImageFallbacks';
import { genreMood, type GenreMood } from './genreMediaGuard';
import { dropDefaultExcludedSlides } from './cardDisplay';

let fontData: ArrayBuffer | undefined;
try {
  const fontPath = path.join(process.cwd(), 'public', 'fonts', 'malgunbd.ttf');
  if (fs.existsSync(fontPath)) {
    const buffer = fs.readFileSync(fontPath);
    fontData = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
    console.log('[CARD GENERATOR] Malgun Gothic Bold font loaded successfully.');
  } else {
    console.warn(`[CARD GENERATOR] Custom font not found at ${fontPath}. Falling back to standard system fonts.`);
  }
} catch (err: any) {
  console.error(`[CARD GENERATOR] Error loading custom font: ${err.message}. Falling back to standard system fonts.`);
}

const PAPER_NOISE =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160"><rect width="160" height="160" fill="white" fill-opacity="0"/><circle cx="12" cy="18" r="1" fill="#000" fill-opacity="0.05"/><circle cx="48" cy="62" r="1" fill="#000" fill-opacity="0.04"/><circle cx="96" cy="34" r="1" fill="#000" fill-opacity="0.05"/><circle cx="132" cy="110" r="1" fill="#000" fill-opacity="0.04"/><circle cx="70" cy="128" r="1" fill="#000" fill-opacity="0.05"/></svg>'
  );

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
  const mood = genreMood(industry);

  for (let i = 0; i < renderSlides.length; i++) {
    const slide = renderSlides[i];
    const isCover = i === 0;
    const isGuide = i === renderSlides.length - 1;
    const backgroundUrl = (slide.backgroundImageUrl || slide.imageUrl || '').trim();
    const userPhoto = isUserUploadedImageUrl(slide.imageUrl) || isUserUploadedImageUrl(slide.backgroundImageUrl);
    const evidence = resolveSlideEvidence(slide.evidence, valueProposition, industry);
    const coverHeadline = formatCoverHeadline(slide.title || topic);

    const slideJsx = isCover
      ? renderCoverCard({
          backgroundUrl,
          brandName,
          title: coverHeadline.text,
          description: slide.description || slide.title,
          evidence,
          userPhoto: userPhoto && Boolean(backgroundUrl),
          mood,
        })
      : isGuide
        ? renderGuideCard({
            brandName,
            title: slide.title,
            description: slide.description || slide.title,
            evidence,
            valueProposition,
            mood,
            ctaTitle: cta.title,
            ctaButton: cta.button,
          })
        : renderInfoCard({
            brandName,
            title: slide.title,
            description: slide.description || slide.title,
            evidence,
            indexLabel: String(i).padStart(2, '0'),
            mood,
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
      imageBuffers.push(Buffer.from(await imageResponse.arrayBuffer()));
    } catch (err: any) {
      console.warn(`[CARD GENERATOR] Slide ${i + 1} render failed, retrying no_photo_template:`, err?.message || err);
      const retryJsx = isCover
        ? renderCoverCard({
            backgroundUrl: '',
            brandName,
            title: coverHeadline.text,
            description: slide.description || slide.title,
            evidence,
            userPhoto: false,
            mood,
          })
        : isGuide
          ? renderGuideCard({
              brandName,
              title: slide.title,
              description: slide.description || slide.title,
              evidence,
              valueProposition,
              mood,
              ctaTitle: cta.title,
              ctaButton: cta.button,
            })
          : renderInfoCard({
              brandName,
              title: slide.title,
              description: slide.description || slide.title,
              evidence,
              indexLabel: String(i).padStart(2, '0'),
              mood,
            });
      const retryResponse = new ImageResponse(retryJsx, responseOptions);
      imageBuffers.push(Buffer.from(await retryResponse.arrayBuffer()));
    }
  }

  return imageBuffers;
}

function editorialShell(mood: GenreMood, children: React.ReactNode): React.JSX.Element {
  return (
    <div
      style={{
        height: '100%',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        overflow: 'hidden',
        background: `linear-gradient(180deg, ${mood.background} 0%, ${mood.backgroundAlt} 100%)`,
        color: mood.text,
        fontFamily: fontData ? 'MalgunGothicBold' : 'sans-serif',
      }}
    >
      <img
        src={PAPER_NOISE}
        width={1080}
        height={1350}
        style={{ position: 'absolute', top: 0, left: 0, width: 1080, height: 1350, opacity: 0.55 }}
      />
      {children}
    </div>
  );
}

function renderCoverCard(params: {
  backgroundUrl: string;
  brandName: string;
  title: string;
  description: string;
  evidence?: string;
  userPhoto?: boolean;
  mood: GenreMood;
}): React.JSX.Element {
  const { backgroundUrl, brandName, title, description, evidence, userPhoto, mood } = params;
  const titleLines = formatCoverHeadline(title).lines;
  if (!backgroundUrl) {
    return editorialShell(
      mood,
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', height: '100%', padding: '120px 96px 140px' }}>
        <div style={{ display: 'flex', width: 72, height: 2, backgroundColor: mood.line, marginBottom: 36 }} />
        <div style={{ display: 'flex', fontSize: 28, color: mood.muted, marginBottom: 28 }}>{brandName}</div>
        <div style={{ display: 'flex', flexDirection: 'column', marginBottom: 28 }}>
          {titleLines.map((line, lineIdx) => (
            <div key={`cover-line-${lineIdx}`} style={{ display: 'flex', fontSize: 64, lineHeight: 1.22, color: mood.text, wordBreak: 'keep-all' }}>
              {line}
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', fontSize: 30, lineHeight: 1.45, color: mood.muted, wordBreak: 'keep-all' }}>{description}</div>
        {evidence ? <div style={{ display: 'flex', marginTop: 24, fontSize: 24, color: mood.text }}>{evidence}</div> : null}
      </div>
    );
  }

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
        background: mood.background,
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
          height: '55%',
          background: 'linear-gradient(to top, rgba(0,0,0,0.82) 0%, rgba(0,0,0,0.38) 60%, transparent 100%)',
        }}
      />
      <div style={{ display: 'flex', flexDirection: 'column', zIndex: 10, padding: '0 70px 80px', width: '100%' }}>
        <div
          style={{
            display: 'flex',
            alignSelf: 'flex-start',
            backgroundColor: mood.accentText,
            color: mood.accent,
            fontSize: 26,
            padding: '10px 22px',
            borderRadius: 999,
            marginBottom: 22,
          }}
        >
          {brandName}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', marginBottom: 16 }}>
          {titleLines.map((line, lineIdx) => (
            <div key={`photo-cover-${lineIdx}`} style={{ display: 'flex', fontSize: 52, color: '#ffffff', lineHeight: 1.25, wordBreak: 'keep-all' }}>
              {line}
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', fontSize: 30, color: 'rgba(255,255,255,0.9)', lineHeight: 1.45, wordBreak: 'keep-all' }}>{description}</div>
        {evidence ? <div style={{ display: 'flex', marginTop: 14, fontSize: 24, color: '#ffffff' }}>{evidence}</div> : null}
      </div>
    </div>
  );
}

function renderInfoCard(params: {
  brandName: string;
  title: string;
  description: string;
  evidence?: string;
  indexLabel: string;
  mood: GenreMood;
}): React.JSX.Element {
  const { brandName, title, description, evidence, indexLabel, mood } = params;
  const items = splitEditorialItems(title, description);
  return editorialShell(
    mood,
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: '108px 92px 120px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 36 }}>
        <div style={{ display: 'flex', fontSize: 24, color: mood.muted }}>{brandName}</div>
        <div style={{ display: 'flex', fontSize: 28, color: mood.text }}>{indexLabel}</div>
      </div>
      <div style={{ display: 'flex', width: '100%', height: 1, backgroundColor: mood.line, marginBottom: 42 }} />
      <div style={{ display: 'flex', fontSize: 48, lineHeight: 1.25, color: mood.text, marginBottom: 36, wordBreak: 'keep-all' }}>{title}</div>
      <div style={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
        {items.map((item, idx) => (
          <div key={`info-${idx}`} style={{ display: 'flex', flexDirection: 'row', alignItems: 'flex-start', marginBottom: 28 }}>
            <div style={{ display: 'flex', width: 72, fontSize: 28, color: mood.accent }}>{String(idx + 1).padStart(2, '0')}</div>
            <div style={{ display: 'flex', flex: 1, fontSize: 30, lineHeight: 1.4, color: mood.muted, wordBreak: 'keep-all' }}>{item}</div>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', flex: 1 }} />
      {evidence ? (
        <div style={{ display: 'flex', borderTop: `1px solid ${mood.line}`, paddingTop: 24, fontSize: 24, color: mood.text }}>{evidence}</div>
      ) : (
        <div style={{ display: 'flex', width: 96, height: 2, backgroundColor: mood.line }} />
      )}
    </div>
  );
}

function renderGuideCard(params: {
  brandName: string;
  title: string;
  description: string;
  evidence?: string;
  valueProposition?: string;
  mood: GenreMood;
  ctaTitle?: string;
  ctaButton?: string;
}): React.JSX.Element {
  const { brandName, title, description, evidence, valueProposition, mood, ctaTitle, ctaButton } = params;
  const guide = extractGuideRows(valueProposition, evidence);
  return editorialShell(
    mood,
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: '100px 88px 108px' }}>
      <div style={{ display: 'flex', fontSize: 24, color: mood.muted, marginBottom: 18 }}>{brandName}</div>
      <div style={{ display: 'flex', width: '100%', height: 1, backgroundColor: mood.line, marginBottom: 32 }} />
      <div style={{ display: 'flex', fontSize: 46, lineHeight: 1.25, color: mood.text, marginBottom: 18, wordBreak: 'keep-all' }}>{title || '운영 안내'}</div>
      <div style={{ display: 'flex', fontSize: 28, lineHeight: 1.4, color: mood.muted, marginBottom: 32, wordBreak: 'keep-all' }}>{description}</div>
      <div style={{ display: 'flex', flexDirection: 'column', width: '100%', marginBottom: 28 }}>
        {guide.hours.map((row) => (
          <div
            key={`${row.label}-${row.value}`}
            style={{
              display: 'flex',
              flexDirection: 'row',
              width: '100%',
              borderBottom: `1px solid ${mood.line}`,
              paddingTop: 14,
              paddingBottom: 14,
            }}
          >
            <div style={{ display: 'flex', width: 220, fontSize: 24, color: mood.text }}>{row.label}</div>
            <div style={{ display: 'flex', flex: 1, fontSize: 24, color: mood.muted, wordBreak: 'keep-all' }}>{row.value}</div>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', flexDirection: 'row', width: '100%', marginBottom: 28 }}>
        <div style={{ display: 'flex', width: 220, fontSize: 24, color: mood.text }}>위치</div>
        <div style={{ display: 'flex', flex: 1, fontSize: 24, color: mood.muted, wordBreak: 'keep-all' }}>{guide.location}</div>
      </div>
      <div style={{ display: 'flex', flex: 1 }} />
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: mood.accent,
          color: mood.accentText,
          fontSize: 28,
          padding: '18px 24px',
          marginBottom: 16,
        }}
      >
        {ctaButton || '방문 안내 보기 →'}
      </div>
      <div style={{ display: 'flex', fontSize: 24, color: mood.muted }}>{ctaTitle || '예약·문의 안내'}</div>
    </div>
  );
}

export type { CardSlide };
