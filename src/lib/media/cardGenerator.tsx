import React from 'react';
import { ImageResponse } from '@vercel/og';
import fs from 'fs';
import path from 'path';
import type { CardSlide } from '../marketing/types';
import { resolveIndustryCta } from '../marketing/industryCta';
import { formatCoverHeadline } from './coverHeadline';
import {
  extractGuideRows,
  extractLocationMeta,
  parseInfoBlocks,
  prepareRenderableSlides,
  resolveSlideEvidence,
} from './cardVisuals';
import { isUserUploadedImageUrl } from './sceneImageFallbacks';
import { genreMood, normalizeGenre, type GenreMood } from './genreMediaGuard';
import { dropDefaultExcludedSlides } from './cardDisplay';
import { resolveIndustryFamily } from '../agents/styleGuards';

function sanitizeClinicCardCopy(text: string, industry?: string): string {
  if (resolveIndustryFamily(industry) !== 'clinic') return text;
  return (text || '')
    .replace(/퇴근 후 아늑한 거실에서,?/g, '')
    .replace(/거실에서,?/g, '')
    .replace(/골반 자가진단/g, '방문 전 확인')
    .replace(/자가진단/g, '확인 포인트')
    .replace(/소파/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function loadFontFile(fileName: string): ArrayBuffer | undefined {
  try {
    const fontPath = path.join(process.cwd(), 'public', 'fonts', fileName);
    if (!fs.existsSync(fontPath)) return undefined;
    const buffer = fs.readFileSync(fontPath);
    return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength);
  } catch (err: any) {
    console.warn(`[CARD GENERATOR] Font load failed (${fileName}):`, err?.message || err);
    return undefined;
  }
}

const pretendardRegular = loadFontFile('Pretendard-Regular.otf');
const pretendardSemiBold = loadFontFile('Pretendard-SemiBold.otf');
const pretendardExtraBold = loadFontFile('Pretendard-ExtraBold.otf');
const malgunBold = loadFontFile('malgunbd.ttf');

const FONT_FAMILY = pretendardRegular || pretendardSemiBold || pretendardExtraBold
  ? 'Pretendard'
  : malgunBold
    ? 'MalgunGothicBold'
    : 'sans-serif';

const PAPER_NOISE =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch"/></filter><rect width="180" height="180" filter="url(#n)" opacity="0.18"/></svg>'
  );

function ogFonts() {
  const fonts: Array<{ name: string; data: ArrayBuffer; weight: 400 | 600 | 700 | 800; style: 'normal' }> = [];
  if (pretendardRegular) fonts.push({ name: 'Pretendard', data: pretendardRegular, weight: 400, style: 'normal' });
  if (pretendardSemiBold) fonts.push({ name: 'Pretendard', data: pretendardSemiBold, weight: 600, style: 'normal' });
  if (pretendardExtraBold) fonts.push({ name: 'Pretendard', data: pretendardExtraBold, weight: 800, style: 'normal' });
  if (!fonts.length && malgunBold) fonts.push({ name: 'MalgunGothicBold', data: malgunBold, weight: 700, style: 'normal' });
  return fonts;
}

function genreBadgeLabel(industry?: string): string {
  const genre = normalizeGenre(industry);
  if (genre === 'medical_rehab') return 'CLINIC GUIDE';
  if (genre === 'cafe_fnb') return 'CAFE JOURNAL';
  if (genre === 'real_estate') return 'HOME BRIEF';
  if (genre === 'home_service') return 'SERVICE NOTE';
  if (genre === 'retail_beauty') return 'EDIT NOTE';
  return 'LOCAL GUIDE';
}

export async function generateCardNewsImages(
  slides: CardSlide[],
  brandName: string,
  topic: string,
  theme: 'modern_dark' | 'clean_light' | 'emerald_pro' | 'warm_editorial' = 'modern_dark',
  industry?: string,
  valueProposition?: string,
  visualStyle?: 'simple' | 'ai_magazine' | 'user_photo'
): Promise<Buffer[]> {
  void theme;
  void visualStyle;
  const imageBuffers: Buffer[] = [];
  const renderSlides = (await prepareRenderableSlides(
    dropDefaultExcludedSlides(slides),
    industry,
    false
  )).slice(0, 4);
  const cta = resolveIndustryCta(industry);
  const mood = genreMood(industry);
  const fonts = ogFonts();

  for (let i = 0; i < renderSlides.length; i++) {
    const slide = renderSlides[i];
    const isCover = i === 0;
    const isGuide = i === renderSlides.length - 1;
    const backgroundUrl = (slide.backgroundImageUrl || slide.imageUrl || '').trim();
    const userPhoto = isUserUploadedImageUrl(slide.imageUrl) || isUserUploadedImageUrl(slide.backgroundImageUrl);
    const evidence = resolveSlideEvidence(slide.evidence, valueProposition, industry);
    const safeTitle = sanitizeClinicCardCopy(slide.title || topic, industry) || topic;
    const safeDescription = sanitizeClinicCardCopy(slide.description || safeTitle, industry) || safeTitle;
    const coverHeadline = formatCoverHeadline(safeTitle);

    const slideJsx = isCover
      ? renderCoverCard({
          backgroundUrl,
          brandName,
          title: coverHeadline.text,
          description: safeDescription,
          evidence,
          userPhoto: Boolean(backgroundUrl) && (userPhoto || backgroundUrl.startsWith('data:image/')),
          mood,
          industry,
          location: extractLocationMeta(brandName, valueProposition),
        })
      : isGuide
        ? renderGuideCard({
            brandName,
            title: safeTitle,
            description: safeDescription,
            evidence,
            valueProposition,
            mood,
            ctaTitle: cta.title,
            ctaButton: cta.button,
          })
        : renderInfoCard({
            brandName,
            title: safeTitle,
            description: safeDescription,
            evidence,
            indexLabel: String(i + 1).padStart(2, '0'),
            mood,
          });

    const responseOptions: any = {
      width: 1080,
      height: 1350,
    };
    if (fonts.length) responseOptions.fonts = fonts;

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
            description: safeDescription,
            evidence,
            userPhoto: false,
            mood,
            industry,
            location: extractLocationMeta(brandName, valueProposition),
          })
        : isGuide
          ? renderGuideCard({
              brandName,
              title: safeTitle,
              description: safeDescription,
              evidence,
              valueProposition,
              mood,
              ctaTitle: cta.title,
              ctaButton: cta.button,
            })
          : renderInfoCard({
              brandName,
              title: safeTitle,
              description: safeDescription,
              evidence,
              indexLabel: String(i + 1).padStart(2, '0'),
              mood,
            });
      const retryResponse = new ImageResponse(retryJsx, responseOptions);
      imageBuffers.push(Buffer.from(await retryResponse.arrayBuffer()));
    }
  }

  return imageBuffers;
}

function editorialShell(mood: GenreMood, children: React.ReactNode, cover = false): React.JSX.Element {
  return (
    <div
      style={{
        height: '100%',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        overflow: 'hidden',
        background: cover
          ? `radial-gradient(circle at 18% 12%, rgba(255,255,255,0.10) 0%, transparent 42%), linear-gradient(165deg, ${mood.cover} 0%, ${mood.cover} 58%, ${mood.text} 100%)`
          : `linear-gradient(180deg, ${mood.background} 0%, ${mood.backgroundAlt} 100%)`,
        color: cover ? mood.coverText : mood.text,
        fontFamily: FONT_FAMILY,
      }}
    >
      <img
        src={PAPER_NOISE}
        width={1080}
        height={1350}
        style={{ position: 'absolute', top: 0, left: 0, width: 1080, height: 1350, opacity: cover ? 0.22 : 0.16 }}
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
  industry?: string;
  location?: string;
}): React.JSX.Element {
  const { backgroundUrl, brandName, title, description, evidence, userPhoto, mood, industry, location } = params;
  const titleLines = formatCoverHeadline(title).lines;
  if (!backgroundUrl) {
    return editorialShell(
      mood,
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          padding: '78px 72px 84px',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
            border: `1px solid ${mood.frame}`,
            padding: '48px 48px 40px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div
              style={{
                display: 'flex',
                border: `1px solid ${mood.frame}`,
                color: mood.frame,
                fontSize: 20,
                fontWeight: 600,
                letterSpacing: 2,
                padding: '8px 16px',
              }}
            >
              {genreBadgeLabel(industry)}
            </div>
            <div style={{ display: 'flex', color: mood.coverMuted, fontSize: 20, fontWeight: 400 }}>01 / 04</div>
          </div>
          <div style={{ display: 'flex', width: 88, height: 2, backgroundColor: mood.frame, marginTop: 40, marginBottom: 28 }} />
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {titleLines.slice(0, 2).map((line, lineIdx) => (
              <div
                key={`cover-line-${lineIdx}`}
                style={{
                  display: 'flex',
                  fontSize: 60,
                  fontWeight: 800,
                  lineHeight: 1.22,
                  letterSpacing: -0.4,
                  color: mood.coverText,
                  wordBreak: 'keep-all',
                }}
              >
                {line}
              </div>
            ))}
          </div>
          <div
            style={{
              display: 'flex',
              marginTop: 28,
              fontSize: 28,
              fontWeight: 400,
              lineHeight: 1.5,
              color: mood.coverMuted,
              wordBreak: 'keep-all',
            }}
          >
            {(description || '').slice(0, 72)}
          </div>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              marginTop: 36,
              padding: '28px 28px',
              border: `1px solid ${mood.frame}`,
            }}
          >
            <div style={{ display: 'flex', fontSize: 20, fontWeight: 600, color: mood.frame, marginBottom: 10 }}>방문 전 핵심</div>
            <div style={{ display: 'flex', fontSize: 26, fontWeight: 600, lineHeight: 1.45, color: mood.coverText, wordBreak: 'keep-all' }}>
              {evidence || location || '운영 시간과 위치를 방문 전에 확인하세요.'}
            </div>
          </div>
          <div style={{ display: 'flex', flex: 1 }} />
          <div style={{ display: 'flex', width: '100%', height: 1, backgroundColor: 'rgba(255,255,255,0.18)', marginBottom: 24 }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', fontSize: 26, fontWeight: 600, color: mood.coverText }}>{brandName}</div>
              <div style={{ display: 'flex', marginTop: 8, fontSize: 20, fontWeight: 400, color: mood.coverMuted }}>
                {location || evidence || '방문 전 안내'}
              </div>
            </div>
            <div style={{ display: 'flex', fontSize: 18, fontWeight: 600, color: mood.frame, letterSpacing: 1 }}>MAGAZINE COVER</div>
          </div>
        </div>
      </div>,
      true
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
        background: mood.cover,
        fontFamily: FONT_FAMILY,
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
          height: '62%',
          background: 'linear-gradient(to top, rgba(8,12,20,0.92) 0%, rgba(8,12,20,0.48) 52%, transparent 100%)',
        }}
      />
      <div style={{ display: 'flex', flexDirection: 'column', zIndex: 10, padding: '0 72px 84px', width: '100%' }}>
        <div
          style={{
            display: 'flex',
            alignSelf: 'flex-start',
            border: `1px solid ${mood.frame}`,
            color: mood.coverText,
            fontSize: 22,
            fontWeight: 600,
            padding: '8px 16px',
            marginBottom: 22,
          }}
        >
          {brandName}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', marginBottom: 16 }}>
          {titleLines.map((line, lineIdx) => (
            <div
              key={`photo-cover-${lineIdx}`}
              style={{ display: 'flex', fontSize: 56, fontWeight: 800, color: '#ffffff', lineHeight: 1.22, wordBreak: 'keep-all' }}
            >
              {line}
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', fontSize: 28, fontWeight: 400, color: 'rgba(255,255,255,0.9)', lineHeight: 1.45, wordBreak: 'keep-all' }}>
          {description}
        </div>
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
  const items = parseInfoBlocks(title, description);
  return editorialShell(
    mood,
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: '72px 64px 60px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28 }}>
        <div style={{ display: 'flex', fontSize: 22, fontWeight: 600, color: mood.muted }}>{brandName}</div>
        <div style={{ display: 'flex', fontSize: 22, fontWeight: 800, color: mood.point }}>{indexLabel}</div>
      </div>
      <div style={{ display: 'flex', fontSize: 40, fontWeight: 800, lineHeight: 1.24, color: mood.text, marginBottom: 28, wordBreak: 'keep-all' }}>
        {title}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', width: '100%', flex: 1 }}>
        {items.map((item, idx) => (
          <div
            key={`info-${idx}`}
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'flex-start',
              backgroundColor: mood.card,
              border: `1px solid ${mood.line}`,
              borderRadius: 24,
              padding: '26px 28px',
              marginBottom: 18,
              flex: 1,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 52,
                height: 52,
                borderRadius: 16,
                backgroundColor: mood.cover,
                color: mood.coverText,
                fontSize: 20,
                fontWeight: 800,
                marginRight: 20,
              }}
            >
              {String(idx + 1).padStart(2, '0')}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
              <div style={{ display: 'flex', fontSize: 28, fontWeight: 800, color: mood.text, marginBottom: 8, wordBreak: 'keep-all' }}>
                {item.title}
              </div>
              <div style={{ display: 'flex', fontSize: 24, fontWeight: 400, lineHeight: 1.45, color: mood.muted, wordBreak: 'keep-all' }}>
                {item.body}
              </div>
            </div>
          </div>
        ))}
      </div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          backgroundColor: mood.cover,
          color: mood.coverText,
          borderRadius: 18,
          padding: '20px 24px',
          fontSize: 22,
          fontWeight: 600,
          marginTop: 8,
        }}
      >
        {evidence || '방문 전에 확인할 핵심만 정리했습니다.'}
      </div>
    </div>
  );
}

function tableRow(label: string, value: string, mood: GenreMood, last = false): React.JSX.Element {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'row',
        width: '100%',
        borderBottom: last ? 'none' : `1px solid ${mood.line}`,
        paddingTop: 18,
        paddingBottom: 18,
      }}
    >
      <div style={{ display: 'flex', width: 220, flexShrink: 0, fontSize: 22, fontWeight: 700, color: mood.muted, paddingRight: 16 }}>{label}</div>
      <div style={{ display: 'flex', flex: 1, fontSize: 24, fontWeight: 600, lineHeight: 1.45, color: mood.text, wordBreak: 'keep-all' }}>{value}</div>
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
  const guide = extractGuideRows(valueProposition, evidence, brandName);
  return editorialShell(
    mood,
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', padding: '64px 56px 56px' }}>
      <div style={{ display: 'flex', fontSize: 22, fontWeight: 600, color: mood.muted, marginBottom: 16 }}>{brandName}</div>
      <div style={{ display: 'flex', fontSize: 42, fontWeight: 800, lineHeight: 1.22, color: mood.text, marginBottom: 12, wordBreak: 'keep-all' }}>
        {title || '운영 안내'}
      </div>
      <div style={{ display: 'flex', fontSize: 24, fontWeight: 400, lineHeight: 1.45, color: mood.muted, marginBottom: 24, wordBreak: 'keep-all' }}>
        {description}
      </div>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: '100%',
          flex: 1,
          backgroundColor: mood.card,
          border: `1px solid ${mood.line}`,
          borderRadius: 24,
          padding: '12px 28px',
          marginBottom: 24,
        }}
      >
        {tableRow('매장명', brandName, mood)}
        {tableRow('위치', guide.location, mood)}
        {guide.hours.map((row, idx) => tableRow(idx === 0 ? '진료·운영' : row.label, row.value, mood))}
        {tableRow('예약·문의', guide.reservation, mood, true)}
      </div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: mood.cover,
          color: mood.coverText,
          fontSize: 28,
          fontWeight: 800,
          padding: '22px 24px',
          borderRadius: 18,
          marginBottom: 14,
        }}
      >
        {ctaButton || '예약 안내 보기'}
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', fontSize: 22, fontWeight: 400, color: mood.muted }}>
        {ctaTitle || '방문 전 확인하기'}
      </div>
    </div>
  );
}

export type { CardSlide };
