import React from 'react';
import { ImageResponse } from '@vercel/og';
import fs from 'fs';
import path from 'path';
import type { CardSlide } from '../marketing/types';
import { formatCoverHeadline } from './coverHeadline';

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
 * - 4가지 명품 테마 지원:
 *   1) modern_dark: 모던 다크 바이올렛 그라데이션
 *   2) clean_light: 파스텔 스카이/화이트 미니멀리즘
 *   3) emerald_pro: 하이테크 포레스트 다크그린 & 에메랄드 민트
 *   4) warm_editorial: 아늑하고 고급스러운 레트로 베이지 & 브라운 웜북톤
 */
/**
 * 카드 상단 한글 배지: 업종/분야 앞부분 또는 주제, 없으면 상호명
 */
function getCardBadgeLabel(brandName: string, topic: string, industry?: string): string {
  const rawIndustry = (industry || '').replace(/[\r\n]+/g, ' ').trim();
  if (rawIndustry) {
    const firstChunk = rawIndustry.split(/[/,·|]/)[0].trim();
    if (firstChunk.length > 18) return firstChunk.slice(0, 18);
    if (firstChunk) return firstChunk;
  }
  const rawTopic = (topic || '').replace(/[\r\n]+/g, ' ').trim();
  if (rawTopic) {
    return rawTopic.length > 18 ? rawTopic.slice(0, 18) : rawTopic;
  }
  return (brandName || '브랜드 가이드').trim();
}

export async function generateCardNewsImages(
  slides: CardSlide[],
  brandName: string,
  topic: string,
  theme: 'modern_dark' | 'clean_light' | 'emerald_pro' | 'warm_editorial' = 'modern_dark',
  industry?: string
): Promise<Buffer[]> {
  const imageBuffers: Buffer[] = [];
  const badgeLabel = getCardBadgeLabel(brandName, topic, industry);

  for (let i = 0; i < slides.length; i++) {
    const slide = slides[i];
    const isFirst = i === 0;
    const isLast = i === slides.length - 1;

    // 슬라이드별 맞춤 JSX 구성
    let slideJsx: React.JSX.Element;

    const magazineBg = slide.backgroundImageUrl || '';
    const coverHeadline = formatCoverHeadline(slide.title || topic);
    if (magazineBg) {
      slideJsx = renderMagazineCard({
        backgroundUrl: magazineBg,
        brandName,
        title: isFirst ? coverHeadline.text : slide.title,
        description: slide.description || slide.title,
        isCover: isFirst,
      });
    } else if (isFirst) {
      let firstBg = 'linear-gradient(135deg, #1e1b4b 0%, #311042 50%, #030712 100%)';
      let firstTitleColor = '#ffffff';
      let firstBadgeColor = '#a78bfa';
      let firstBadgeBg = 'rgba(255, 255, 255, 0.1)';
      let firstBrandColor = '#ec4899';
      let firstBrandBg = 'rgba(236, 72, 153, 0.1)';
      let firstBrandBorder = '1px solid rgba(236, 72, 153, 0.3)';

      if (theme === 'clean_light') {
        firstBg = 'linear-gradient(135deg, #fef2f2 0%, #f5f3ff 50%, #e0f2fe 100%)';
        firstTitleColor = '#1e1b4b';
        firstBadgeColor = '#4f46e5';
        firstBadgeBg = 'rgba(79, 70, 229, 0.08)';
        firstBrandColor = '#4f46e5';
        firstBrandBg = 'rgba(79, 70, 229, 0.05)';
        firstBrandBorder = '1px solid rgba(79, 70, 229, 0.15)';
      } else if (theme === 'emerald_pro') {
        firstBg = 'linear-gradient(135deg, #064e3b 0%, #022c22 50%, #022c22 100%)';
        firstTitleColor = '#34d399';
        firstBadgeColor = '#34d399';
        firstBadgeBg = 'rgba(52, 211, 153, 0.1)';
        firstBrandColor = '#10b981';
        firstBrandBg = 'rgba(16, 185, 129, 0.1)';
        firstBrandBorder = '1px solid rgba(16, 185, 129, 0.3)';
      } else if (theme === 'warm_editorial') {
        firstBg = 'linear-gradient(135deg, #fefaf6 0%, #faf3eb 100%)';
        firstTitleColor = '#451a03';
        firstBadgeColor = '#b45309';
        firstBadgeBg = 'rgba(180, 83, 9, 0.08)';
        firstBrandColor = '#78350f';
        firstBrandBg = 'rgba(120, 53, 15, 0.05)';
        firstBrandBorder = '1px solid rgba(120, 53, 15, 0.15)';
      }

      if (slide.imageUrl) {
        slideJsx = (
          <div
            style={{
              height: '100%',
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              position: 'relative',
              background: '#090d16',
              padding: '80px 70px',
              fontFamily: fontData ? 'MalgunGothicBold' : 'sans-serif',
            }}
          >
            {/* Background image covering whole slide with dark overlay */}
            <img
              src={slide.imageUrl}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '1080px',
                height: '1350px',
                objectFit: 'cover',
                opacity: 0.35,
              }}
            />
            
            {/* Top Chapter */}
            <div style={{ display: 'flex', flexDirection: 'column', width: '100%', zIndex: 10 }}>
              <span style={{ fontSize: '24px', color: firstTitleColor === '#1e1b4b' ? '#4f46e5' : '#34d399', fontWeight: 'bold', letterSpacing: '0.5px' }}>
                {badgeLabel}
              </span>
            </div>

            {/* Title / Subtitle — 1번 표지는 22자 이내 2줄 요약 (블로그 긴 제목 미사용) */}
            <div style={{ display: 'flex', flexDirection: 'column', width: '100%', zIndex: 10 }}>
              {coverHeadline.lines.map((line, lineIdx) => (
                <div
                  key={`photo-cover-${lineIdx}`}
                  style={{
                    display: 'flex',
                    fontSize: '56px',
                    fontWeight: 'bold',
                    color: firstTitleColor === '#1e1b4b' ? '#1e1b4b' : '#ffffff',
                    lineHeight: '1.3',
                    wordBreak: 'keep-all',
                    marginBottom: '8px',
                  }}
                >
                  {line}
                </div>
              ))}
              <div style={{ display: 'flex', fontSize: '32px', color: firstTitleColor === '#1e1b4b' ? '#4b5563' : '#94a3b8', lineHeight: '1.4', wordBreak: 'keep-all', marginTop: '12px' }}>
                {slide.description}
              </div>
            </div>

            {/* Bottom info */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', width: '100%', borderTop: '2px solid rgba(255, 255, 255, 0.1)', paddingTop: '20px', zIndex: 10 }}>
              <span style={{ fontSize: '24px', color: firstBrandColor, fontWeight: 'bold' }}>
                {brandName}
              </span>
            </div>
          </div>
        );
      } else {
        slideJsx = (
          <div
            style={{
              height: '100%',
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              alignItems: 'center',
              background: firstBg,
              padding: '80px 60px',
              color: firstTitleColor,
              fontFamily: fontData ? 'MalgunGothicBold' : 'sans-serif',
            }}
          >
            {/* 상단 태그 */}
            <div
              style={{
                display: 'flex',
                padding: '12px 24px',
                backgroundColor: firstBadgeBg,
                borderRadius: '50px',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                fontSize: '24px',
                fontWeight: 'bold',
                color: firstBadgeColor,
                letterSpacing: '0.5px',
              }}
            >
              {badgeLabel}
            </div>

            {/* 중앙 후킹 제목 */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                width: '100%',
                padding: '0 20px',
              }}
            >
              {coverHeadline.lines.map((line, lineIdx) => (
                <div
                  key={`cover-${lineIdx}`}
                  style={{
                    display: 'flex',
                    fontSize: '64px',
                    fontWeight: 'bold',
                    lineHeight: '1.25',
                    color: firstTitleColor,
                    marginBottom: '8px',
                    wordBreak: 'keep-all',
                  }}
                >
                  {line}
                </div>
              ))}
            </div>

            {/* 하단 브랜드 안내 */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
              }}
            >
              <div
                style={{
                  fontSize: '24px',
                  color: theme === 'clean_light' || theme === 'warm_editorial' ? '#4b5563' : '#9ca3af',
                  marginBottom: '10px',
                }}
              >
                {slide.description}
              </div>
              <div
                style={{
                  display: 'flex',
                  fontSize: '28px',
                  fontWeight: 'bold',
                  color: firstBrandColor,
                  backgroundColor: firstBrandBg,
                  padding: '10px 30px',
                  borderRadius: '30px',
                  border: firstBrandBorder,
                }}
              >
                {brandName}
              </div>
            </div>
          </div>
        );
      }
    } else if (isLast) {
      let lastBg = 'linear-gradient(135deg, #022c22 0%, #064e3b 60%, #020617 100%)';
      let lastBadgeColor = '#34d399';
      let lastCardBg = 'rgba(255, 255, 255, 0.05)';
      let lastCardBorder = '1px solid rgba(255, 255, 255, 0.1)';
      let lastCheckColor = '#10b981';
      let lastDescColor = '#e2e8f0';
      let lastBtnBg = 'linear-gradient(90deg, #10b981 0%, #059669 100%)';
      let lastBtnColor = '#ffffff';
      let lastLabelColor = '#ffffff';

      if (theme === 'clean_light') {
        lastBg = 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)';
        lastBadgeColor = '#2563eb';
        lastCardBg = '#ffffff';
        lastCardBorder = '1px solid #bfdbfe';
        lastCheckColor = '#2563eb';
        lastDescColor = '#1e293b';
        lastBtnBg = 'linear-gradient(90deg, #3b82f6 0%, #1d4ed8 100%)';
        lastBtnColor = '#ffffff';
        lastLabelColor = '#1e293b';
      } else if (theme === 'emerald_pro') {
        lastBg = 'linear-gradient(135deg, #022c22 0%, #065f46 100%)';
        lastBadgeColor = '#34d399';
        lastCardBg = 'rgba(16, 185, 129, 0.1)';
        lastCardBorder = '1px solid rgba(52, 211, 153, 0.3)';
        lastCheckColor = '#34d399';
        lastDescColor = '#ecfdf5';
        lastBtnBg = 'linear-gradient(90deg, #34d399 0%, #059669 100%)';
        lastBtnColor = '#ffffff';
        lastLabelColor = '#ffffff';
      } else if (theme === 'warm_editorial') {
        lastBg = 'linear-gradient(135deg, #271c19 0%, #1e1310 100%)';
        lastBadgeColor = '#f97316';
        lastCardBg = 'rgba(251, 240, 227, 0.04)';
        lastCardBorder = '1px solid rgba(180, 83, 9, 0.15)';
        lastCheckColor = '#f97316';
        lastDescColor = '#fafaf9';
        lastBtnBg = 'linear-gradient(90deg, #b45309 0%, #78350f 100%)';
        lastBtnColor = '#ffffff';
        lastLabelColor = '#ffffff';
      }

      slideJsx = (
        <div
          style={{
            height: '100%',
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            alignItems: 'center',
            background: lastBg,
            padding: '64px 60px 96px',
            color: lastLabelColor,
            fontFamily: fontData ? 'MalgunGothicBold' : 'sans-serif',
          }}
        >
          {/* 상단 가이드 */}
          <div
            style={{
              display: 'flex',
              fontSize: '26px',
              fontWeight: 'bold',
              color: lastBadgeColor,
              letterSpacing: '1px',
            }}
          >
            🎯 핵심 요약 & 실천하기
          </div>

          {/* 중간 해결책 카드 */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              backgroundColor: lastCardBg,
              borderRadius: '24px',
              border: lastCardBorder,
              padding: '34px 40px 50px',
              width: '100%',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.3)',
            }}
          >
            <div
              style={{
                fontSize: '44px',
                fontWeight: 'bold',
                color: lastCheckColor,
                marginBottom: '20px',
                borderBottom: `2px solid ${lastCheckColor}33`,
                paddingBottom: '15px',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              ✅ {slide.title}
            </div>
            <div
              style={{
                fontSize: '32px',
                lineHeight: '1.6',
                color: lastDescColor,
                wordBreak: 'keep-all',
              }}
            >
              {slide.description}
            </div>
          </div>

          {/* 하단 브랜드 CTA 버튼 형태 디자인 (하단 잘림 방지를 위해 16px 상향) */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              width: '100%',
              marginBottom: '16px',
              paddingBottom: '16px',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                width: '100%',
                background: lastBtnBg,
                padding: '24px',
                borderRadius: '16px',
                fontSize: '36px',
                fontWeight: 'bold',
                color: lastBtnColor,
                boxShadow: `0 10px 15px -3px ${lastCheckColor}40`,
                textAlign: 'center',
                transform: 'translateY(-16px)',
              }}
            >
              {brandName} 알아보기
            </div>
            <div
              style={{
                fontSize: '24px',
                color: theme === 'clean_light' || theme === 'warm_editorial' ? '#4b5563' : '#9ca3af',
                marginTop: '15px',
              }}
            >
              상세 내용은 발행된 본문 가이드 링크에서 확인하세요!
            </div>
          </div>
        </div>
      );
    } else {
      let midBg = 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)';
      let midBorder = '30px solid #ffffff';
      let midTextColor = '#0f172a';
      let midTitleColor = '#1e293b';
      let midDescColor = '#475569';
      let midBadgeBg = '#3b82f6';
      let midBadgeColor = '#ffffff';
      let midWMBg = '#e2e8f0';
      let midWMText = '#3b82f6';

      if (theme === 'clean_light') {
        midBg = '#ffffff';
        midBorder = '20px solid #f1f5f9';
        midTextColor = '#1e293b';
        midTitleColor = '#0f172a';
        midDescColor = '#334155';
        midBadgeBg = '#ef4444';
        midBadgeColor = '#ffffff';
        midWMBg = '#f8fafc';
        midWMText = '#ef4444';
      } else if (theme === 'emerald_pro') {
        midBg = 'linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 100%)';
        midBorder = '24px solid #d1fae5';
        midTextColor = '#064e3b';
        midTitleColor = '#065f46';
        midDescColor = '#047857';
        midBadgeBg = '#10b981';
        midBadgeColor = '#ffffff';
        midWMBg = '#e6f4ea';
        midWMText = '#10b981';
      } else if (theme === 'warm_editorial') {
        midBg = '#fdfcfa';
        midBorder = '30px solid #f5ebd9';
        midTextColor = '#2d1a0f';
        midTitleColor = '#451a03';
        midDescColor = '#78350f';
        midBadgeBg = '#c2410c';
        midBadgeColor = '#ffffff';
        midWMBg = '#fbf0e3';
        midWMText = '#c2410c';
      }

      if (slide.imageUrl) {
        slideJsx = (
          <div
            style={{
              height: '100%',
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              background: theme === 'clean_light' || theme === 'emerald_pro' || theme === 'warm_editorial' ? midBg : '#0f172a',
              padding: '70px',
              color: theme === 'clean_light' || theme === 'emerald_pro' || theme === 'warm_editorial' ? midTextColor : '#ffffff',
              fontFamily: fontData ? 'MalgunGothicBold' : 'sans-serif',
            }}
          >
            {/* Top Indicator */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
              <div style={{ backgroundColor: midBadgeBg, color: midBadgeColor, fontSize: '20px', fontWeight: 'bold', padding: '6px 16px', borderRadius: '8px' }}>
                POINT 0{slide.slide_number}
              </div>
              <div style={{ fontSize: '20px', color: '#64748b', fontWeight: 'bold' }}>
                {slide.slide_number} / {slides.length}
              </div>
            </div>

            {/* Center Rounded Photo Frame */}
            <div
              style={{
                display: 'flex',
                width: '100%',
                height: '520px',
                borderRadius: '24px',
                overflow: 'hidden',
                border: theme === 'clean_light' ? '3px solid #e2e8f0' : '3px solid rgba(255, 255, 255, 0.1)',
                boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.3)',
                margin: '30px 0',
              }}
            >
              <img
                src={slide.imageUrl}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                }}
              />
            </div>

            {/* Bottom text box */}
            <div style={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
              <div style={{ fontSize: '42px', fontWeight: 'bold', color: theme === 'clean_light' || theme === 'emerald_pro' || theme === 'warm_editorial' ? midTitleColor : '#f8fafc', lineHeight: '1.3', marginBottom: '16px', wordBreak: 'keep-all' }}>
                {slide.title}
              </div>
              <div style={{ fontSize: '28px', lineHeight: '1.5', color: theme === 'clean_light' || theme === 'emerald_pro' || theme === 'warm_editorial' ? midDescColor : '#94a3b8', wordBreak: 'keep-all' }}>
                {slide.description}
              </div>
            </div>

            {/* Footer */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', borderTop: '2px solid rgba(148, 163, 184, 0.15)', paddingTop: '20px', width: '100%' }}>
              <span style={{ fontSize: '22px', color: midWMText, fontWeight: 'bold' }}>
                {brandName}
              </span>
            </div>
          </div>
        );
      } else {
        slideJsx = (
          <div
            style={{
              height: '100%',
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              background: midBg,
              padding: '70px',
              color: midTextColor,
              border: midBorder,
              fontFamily: fontData ? 'MalgunGothicBold' : 'sans-serif',
            }}
          >
            {/* 상단 챕터 지시 */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                width: '100%',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  backgroundColor: midBadgeBg,
                  color: midBadgeColor,
                  fontSize: '22px',
                  fontWeight: 'bold',
                  padding: '6px 16px',
                  borderRadius: '8px',
                }}
              >
                POINT 0{slide.slide_number}
              </div>
              <div style={{ display: 'flex', fontSize: '22px', color: '#64748b', fontWeight: 'bold' }}>
                {slide.slide_number} / {slides.length}
              </div>
            </div>

            {/* 중앙 핵심 주제 텍스트 박스 */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                width: '100%',
                margin: '40px 0',
              }}
            >
              <div
                style={{
                  fontSize: '48px',
                  fontWeight: 'bold',
                  color: midTitleColor,
                  lineHeight: '1.3',
                  marginBottom: '24px',
                  wordBreak: 'keep-all',
                }}
              >
                {slide.title}
              </div>
              <div
                style={{
                  fontSize: '34px',
                  lineHeight: '1.6',
                  color: midDescColor,
                  wordBreak: 'keep-all',
                }}
              >
                {slide.description}
              </div>
            </div>

            {/* 하단 브랜드 워터마크 */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'flex-end',
                alignItems: 'center',
                borderTop: '2px solid #e2e8f0',
                paddingTop: '20px',
                width: '100%',
              }}
            >
              <span style={{ fontSize: '24px', color: midWMText, fontWeight: 'bold' }}>
                {brandName}
              </span>
            </div>
          </div>
        );
      }
    }

    // ImageResponse 설정 옵션 조립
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

    // @vercel/og ImageResponse를 이용해 이미지 빌드
    const imageResponse = new ImageResponse(slideJsx, responseOptions);
    
    // Response를 ArrayBuffer 및 Buffer로 변환
    const arrayBuffer = await imageResponse.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    imageBuffers.push(buffer);
  }

  return imageBuffers;
}

function renderMagazineCard(params: {
  backgroundUrl: string;
  brandName: string;
  title: string;
  description: string;
  isCover?: boolean;
}): React.JSX.Element {
  const { backgroundUrl, brandName, title, description, isCover } = params;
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
        background: '#090d16',
        fontFamily: fontData ? 'MalgunGothicBold' : 'sans-serif',
      }}
    >
      <img
        src={backgroundUrl}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '1080px',
          height: '1350px',
          objectFit: 'cover',
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: '55%',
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
          }}
        >
          {description}
        </div>
      </div>
    </div>
  );
}

export type { CardSlide };
