'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Type,
  Image as ImageIcon,
  Clapperboard,
  Sparkles,
  Layers,
  MousePointer2,
  Mic2,
  Captions,
  Upload,
} from 'lucide-react';

/**
 * 미리캔버스형 화이트 + 로열 인디고 B2B SaaS 랜딩
 * — 완성 에셋 쇼케이스 중심, 와이어프레임/스켈레톤 없음
 */

const CAFE_IMG = 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=1200&q=80';
const INTERIOR_IMG = 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=1200&q=80';
const CONTRACT_IMG = 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=1200&q=80';
const LEGAL_IMG = 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=1200&q=80';
const CLINIC_IMG = 'https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&w=1200&q=80';
const SHOP_IMG = 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1200&q=80';
const FOOD_IMG = 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1200&q=80';
const BOX_IMG = 'https://images.unsplash.com/photo-1600518464441-9154a4dea21b?auto=format&fit=crop&w=1200&q=80';

const VOICE_CHIPS = [
  { name: '서연', desc: '20대 밝은 톤' },
  { name: '지민', desc: '20대 트렌디' },
  { name: '하은', desc: '30대 아나운서' },
  { name: '수진', desc: '40대 따뜻한 상담' },
  { name: '도윤', desc: '20대 깔끔한 청년' },
  { name: '민재', desc: '20대 친근한 친구' },
  { name: '지훈', desc: '30대 신뢰감 전문가' },
  { name: '현우', desc: '40대 중후한 저음' },
];

type IndustryId = 'cafe' | 'clinic' | 'legal' | 'estate' | 'shop';

const INDUSTRIES: { id: IndustryId; label: string }[] = [
  { id: 'cafe', label: '카페·음식점' },
  { id: 'clinic', label: '병원·클리닉' },
  { id: 'legal', label: '법률·세무 전문직' },
  { id: 'estate', label: '부동산·인테리어' },
  { id: 'shop', label: '온라인 쇼핑몰' },
];

const TEMPLATES: Record<IndustryId, { kind: '카드뉴스' | '숏폼' | '블로그'; title: string; caption: string; img: string }[]> = {
  cafe: [
    { kind: '카드뉴스', title: '오픈 3주 만에 웨이팅이 생긴 이유', caption: '성수동 로컬 카페 5장 캐러셀', img: 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=800&q=80' },
    { kind: '숏폼', title: '시그니처 라떼는 이렇게 나옵니다', caption: '9:16 릴스 · 성우 서연', img: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=800&q=80' },
    { kind: '블로그', title: '단골이 늘면 매출이 바뀌는 메뉴판 카피', caption: 'SEO 가이드 1,720자', img: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=800&q=80' },
    { kind: '카드뉴스', title: '주말 브런치 라인업 한 장 요약', caption: '인스타 피드용 1080×1350', img: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=800&q=80' },
  ],
  clinic: [
    { kind: '카드뉴스', title: '첫 방문 전 꼭 알아야 할 3가지', caption: '피부과 상담 전환 캐러셀', img: 'https://images.unsplash.com/photo-1629909613654-28e377c37b09?auto=format&fit=crop&w=800&q=80' },
    { kind: '숏폼', title: '시술 전후, 이렇게 달라집니다', caption: '쇼츠 35초 · 성우 수아', img: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=800&q=80' },
    { kind: '블로그', title: '건강보험 적용, 어디까지 가능한가', caption: '검색 유입형 칼럼', img: 'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=800&q=80' },
    { kind: '카드뉴스', title: '예약 전 체크리스트 PDF', caption: 'CTA 엔딩 슬라이드 포함', img: 'https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&w=800&q=80' },
  ],
  legal: [
    { kind: '카드뉴스', title: '전세 계약 전 꼭 확인할 특약', caption: '법률 콘텐츠 5장', img: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=800&q=80' },
    { kind: '숏폼', title: '모르면 보증금 날립니다', caption: '틱톡·릴스 동시 출력', img: 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=800&q=80' },
    { kind: '블로그', title: '보증금 지키는 필수 특약 4가지 총정리', caption: 'SEO 점수 98점 원고', img: 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=800&q=80' },
    { kind: '카드뉴스', title: '무료 체크리스트 PDF 받기', caption: '전환 CTA 엔딩 카드', img: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=80' },
  ],
  estate: [
    { kind: '카드뉴스', title: '첫 집 마련 전 놓치기 쉬운 비용', caption: '부동산 에디토리얼 4장', img: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80' },
    { kind: '숏폼', title: '이사·도배비부터 매월 관리비까지', caption: '9:16 라이프스타일 컷', img: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=800&q=80' },
    { kind: '블로그', title: '매매가만 보면 낭패 보는 이유', caption: '네이버 상위 노출형', img: 'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=800&q=80' },
    { kind: '카드뉴스', title: '인테리어 견적, 이렇게 비교하세요', caption: '현장 사진 매거진 톤', img: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=800&q=80' },
  ],
  shop: [
    { kind: '카드뉴스', title: '이번 주 신상, 왜 품절됐을까', caption: '쇼핑몰 캐러셀 5장', img: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=800&q=80' },
    { kind: '숏폼', title: '언박싱 3초 훅 + 구매 CTA', caption: '릴스 자동 업로드', img: 'https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?auto=format&fit=crop&w=800&q=80' },
    { kind: '블로그', title: '재구매를 만드는 상세페이지 카피', caption: 'SEO · 전환 동시 설계', img: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=800&q=80' },
    { kind: '카드뉴스', title: '후기 기반 신뢰 슬라이드', caption: '리뷰 하이라이트 카드', img: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80' },
  ],
};

function SafePhoto({
  src,
  alt,
  className = '',
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [ok, setOk] = useState(true);
  return (
    <div className={`relative overflow-hidden bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-600 ${className}`}>
      {ok && (
        <img
          src={src}
          alt={alt}
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => setOk(false)}
        />
      )}
    </div>
  );
}

function TemplateCover({ src, alt }: { src: string; alt: string }) {
  const [ok, setOk] = useState(true);
  return (
    <>
      {ok && (
        <img
          src={src}
          alt={alt}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          onError={() => setOk(false)}
        />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
    </>
  );
}

const CARD_NEWS_COVER_IMG =
  'https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=800&q=80';

function CardNewsCover() {
  const [ok, setOk] = useState(true);
  return (
    <div className="aspect-[4/5] rounded-2xl overflow-hidden border border-slate-200 shadow-sm relative bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-600">
      {ok && (
        <img
          src={CARD_NEWS_COVER_IMG}
          alt="전세 계약 표지"
          className="absolute inset-0 w-full h-full object-cover"
          onError={() => setOk(false)}
        />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
      <span className="absolute top-3 left-3 z-10 bg-white/95 backdrop-blur-sm shadow-sm text-slate-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full">
        01 / 04 · SWIPE →
      </span>
      <div className="absolute bottom-4 left-3 right-3 z-10">
        <span className="inline-block bg-yellow-400 text-slate-900 text-[10px] font-extrabold px-2 py-0.5 rounded-full mb-2">COVER</span>
        <p className="text-white text-[15px] sm:text-base font-extrabold leading-snug">
          전세 계약 전, 이것만은 꼭 확인하세요
        </p>
        <p className="text-white/85 text-[11px] font-semibold mt-1.5 leading-snug">
          보증금 지키는 핵심 특약 총정리
        </p>
      </div>
    </div>
  );
}

function Waveform() {
  return (
    <div className="flex items-end gap-[3px] h-8">
      {Array.from({ length: 22 }).map((_, i) => (
        <span
          key={i}
          className="audio-bar w-[3px] rounded-full bg-yellow-400"
          style={{
            height: `${28 + ((i * 17) % 48)}%`,
            animationDelay: `${(i % 8) * 0.08}s`,
          }}
        />
      ))}
    </div>
  );
}

export default function LandingPage() {
  const [previewTab, setPreviewTab] = useState<'blog' | 'card' | 'short'>('blog');
  const [heroVoice, setHeroVoice] = useState(0);
  const [autoPublish, setAutoPublish] = useState(true);
  const [shortVoice, setShortVoice] = useState(0);
  const [industry, setIndustry] = useState<IndustryId>('estate');

  return (
    <div className="bg-[#F8FAFC] text-slate-900 min-h-screen font-sans selection:bg-indigo-100 selection:text-indigo-900">
      {/* GNB */}
      <header className="bg-white/95 backdrop-blur border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              AI Marketing <span className="text-indigo-600">Team</span>
            </span>
            <span className="hidden sm:inline-flex bg-indigo-50 border border-indigo-100 text-indigo-700 text-[10px] font-bold px-2 py-0.5 rounded-full">
              SaaS
            </span>
          </div>
          <nav className="hidden md:flex items-center gap-8 text-sm font-semibold text-slate-600">
            <a href="#features" className="hover:text-indigo-600 transition">기능</a>
            <a href="#preview" className="hover:text-indigo-600 transition">생성 예시</a>
            <a href="#templates" className="hover:text-indigo-600 transition">업종 템플릿</a>
            <a href="#pricing" className="hover:text-indigo-600 transition">요금제</a>
          </nav>
          <div className="flex items-center gap-3">
            <Link href="/login" className="text-sm font-bold text-slate-600 hover:text-slate-900 transition">
              로그인
            </Link>
            <Link
              href="/login"
              className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold px-4 py-2 rounded-xl transition"
            >
              무료 체험
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-white">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(79,70,229,0.08),transparent_50%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,rgba(124,58,237,0.06),transparent_45%)]" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 relative z-10 grid lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] gap-10 lg:gap-12 items-center">
          <div>
            <p className="text-xs font-bold text-indigo-600 tracking-wider uppercase mb-4">
              1인 기업 · 소상공인 전용
            </p>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.15] mb-5">
              AI Marketing Team
            </h1>
            <p className="text-lg sm:text-xl text-slate-600 leading-relaxed mb-3 font-semibold">
              내 브랜드의 홍보를 담당하는 24시간 AI 마케팅 부서
            </p>
            <p className="text-sm sm:text-base text-slate-500 leading-relaxed mb-8 max-w-xl">
              SEO 블로그·카드뉴스·9:16 숏폼까지. 기획부터 성우 음성 합성·배포까지 한 흐름으로 자동 구동합니다.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <Link
                href="/login"
                className="inline-flex justify-center bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-6 py-3.5 rounded-xl transition text-center"
              >
                5회 무료 크레딧 받기
              </Link>
              <a
                href="#features"
                className="inline-flex justify-center bg-white border border-slate-200 hover:border-indigo-200 text-slate-700 font-bold px-6 py-3.5 rounded-xl transition text-center"
              >
                작동 원리 보기
              </a>
            </div>
          </div>

          {/* 올인원 AI 마케팅 스튜디오 목업 */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="h-11 px-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/80">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" />
              </div>
              <p className="text-[11px] font-bold text-slate-700 tracking-tight">올인원 AI 마케팅 스튜디오</p>
              <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 border border-indigo-100 px-2 py-0.5 rounded-full">LIVE</span>
            </div>
            <div className="flex min-h-[420px]">
              <aside className="hidden sm:flex w-12 border-r border-slate-200 bg-white flex-col items-center py-3 gap-1">
                {[MousePointer2, Type, ImageIcon, Clapperboard, Sparkles, Layers].map((Icon, idx) => (
                  <span
                    key={idx}
                    className={`h-8 w-8 rounded-lg flex items-center justify-center ${
                      idx === 3 ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:bg-slate-50 hover:text-indigo-600'
                    }`}
                  >
                    <Icon className="w-4 h-4" strokeWidth={1.85} />
                  </span>
                ))}
              </aside>

              <div className="flex-1 bg-[#F8FAFC] p-3 sm:p-4 min-w-0">
                <div className="relative h-full min-h-[380px] rounded-xl overflow-hidden border border-slate-200 shadow-sm">
                  <SafePhoto src={CAFE_IMG} alt="성수동 로컬 카페 매거진 커버" className="absolute inset-0" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-black/5" />
                  <div className="absolute top-4 left-4 flex items-center gap-2">
                    <span className="bg-yellow-400 text-slate-900 text-[10px] font-extrabold px-2.5 py-1 rounded-full">
                      CARD NEWS
                    </span>
                    <span className="bg-white/15 backdrop-blur text-white text-[10px] font-bold px-2.5 py-1 rounded-full border border-white/20">
                      1080×1350
                    </span>
                  </div>
                  <div className="absolute bottom-5 left-4 right-28 sm:right-32">
                    <p className="text-white text-xl sm:text-2xl font-extrabold leading-snug tracking-tight drop-shadow-md">
                      성수동 로컬 카페,
                      <br />
                      오픈 3주 만에 웨이팅 만든
                      <br />
                      콘텐츠 전략
                    </p>
                    <p className="text-white/80 text-[11px] mt-2 font-medium">AI 매거진 타이포 · 실사 배경 합성</p>
                  </div>
                  <div className="absolute right-3 bottom-3 w-[72px] sm:w-[86px] aspect-[9/16] rounded-xl overflow-hidden border-2 border-white shadow-lg">
                    <SafePhoto src={FOOD_IMG} alt="9:16 숏폼 프리뷰" className="absolute inset-0" />
                    <div className="absolute inset-0 bg-black/25" />
                    <span className="absolute top-1.5 left-1/2 -translate-x-1/2 bg-yellow-400 text-[8px] font-extrabold px-1.5 py-0.5 rounded-full text-slate-900 whitespace-nowrap">
                      SHORTS
                    </span>
                    <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 text-white text-[8px] font-bold">9:16</span>
                  </div>
                </div>
              </div>

              <aside className="hidden md:flex w-[200px] border-l border-slate-200 bg-white p-3 flex-col gap-3">
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1">
                    <Mic2 className="w-3 h-3 text-indigo-600" /> AI 성우
                  </p>
                  <div className="space-y-1">
                    {VOICE_CHIPS.slice(0, 3).map((v, idx) => (
                      <button
                        key={v.name}
                        type="button"
                        onClick={() => setHeroVoice(idx)}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                          heroVoice === idx
                            ? 'bg-indigo-50 border-indigo-600 text-indigo-700'
                            : 'bg-white border-slate-200 text-slate-600 hover:border-indigo-200'
                        }`}
                      >
                        {v.name} · {v.desc}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1">
                    <Captions className="w-3 h-3 text-indigo-600" /> 자막 스타일
                  </p>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2">
                    <p className="text-[11px] font-extrabold text-slate-900">매거진 하이라이트</p>
                    <p className="text-[10px] text-slate-500 mt-0.5">노란 강조 · 흰 본문 · 검정 외곽</p>
                  </div>
                </div>
                <div className="mt-auto rounded-xl border border-slate-200 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-bold text-slate-800 flex items-center gap-1">
                      <Upload className="w-3 h-3 text-indigo-600" /> 자동 발행
                    </p>
                    <button
                      type="button"
                      onClick={() => setAutoPublish((v) => !v)}
                      className={`relative inline-flex h-5 w-9 rounded-full transition ${autoPublish ? 'bg-indigo-600' : 'bg-slate-200'}`}
                      aria-label="자동 발행 스위치"
                    >
                      <span
                        className="absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition"
                        style={{ left: autoPublish ? '18px' : '2px' }}
                      />
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1.5 leading-snug">릴스 · 쇼츠 · 틱톡 예약 업로드</p>
                </div>
              </aside>
            </div>
          </div>
        </div>
      </section>

      {/* 핵심 기능 4단 */}
      <section id="features" className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 mb-3">
              4대 멀티 에이전트 협업
            </h2>
            <p className="text-slate-500 max-w-2xl mx-auto text-sm sm:text-base">
              주제 발굴부터 검수·미디어 합성·배포까지, 한 파이프라인으로 이어집니다.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { step: '01', title: '트렌드 · 주제 분석', desc: '업종과 과거 발행 이력을 보고 중복 없는 주제와 슬러그를 매일 발굴합니다.', accent: 'text-indigo-600 bg-indigo-50' },
              { step: '02', title: '옴니채널 카피', desc: 'SEO 블로그, 스레드, 카드뉴스 문구, 숏폼 대본을 톤앤매너 로테이션으로 동시 집필합니다.', accent: 'text-violet-600 bg-violet-50' },
              { step: '03', title: '비평가 검수', desc: '금칙어·AI 말투를 채점하고, 기준 미달 시 재작성 루프로 품질을 맞춥니다.', accent: 'text-indigo-600 bg-indigo-50' },
              { step: '04', title: '미디어 · 배포', desc: '카드뉴스 PNG와 숏폼 영상을 합성하고, 예약 시간에 맞춰 채널로 발행합니다.', accent: 'text-violet-600 bg-violet-50' },
            ].map((item) => (
              <div key={item.step} className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6">
                <span className={`inline-flex text-[11px] font-extrabold px-2.5 py-1 rounded-lg ${item.accent}`}>
                  STEP {item.step}
                </span>
                <h3 className="text-lg font-bold text-slate-900 mt-4 mb-2">{item.title}</h3>
                <p className="text-sm text-slate-500 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 생성 예시 탭 */}
      <section id="preview" className="py-20 border-y border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 mb-3">
              생성 예시 미리보기
            </h2>
            <p className="text-slate-500 text-sm sm:text-base">업로드해도 손색없는 실제 완성 결과물입니다.</p>
          </div>
          <div className="flex justify-center gap-2 mb-10">
            {([
              { id: 'blog' as const, label: 'SEO 블로그' },
              { id: 'card' as const, label: '카드뉴스' },
              { id: 'short' as const, label: '숏폼 9:16' },
            ]).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPreviewTab(tab.id)}
                className={`px-4 py-2 rounded-xl text-sm font-bold transition ${
                  previewTab === tab.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {previewTab === 'blog' && (
            <div className="grid lg:grid-cols-5 gap-6 items-start">
              <article className="lg:col-span-3 bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                <SafePhoto src={CONTRACT_IMG} alt="전세 특약 가이드 커버" className="h-52 sm:h-64" />
                <div className="p-6 sm:p-8">
                  <span className="text-[10px] font-extrabold text-indigo-600 uppercase tracking-wider">매거진 칼럼 · SEO</span>
                  <h3 className="text-2xl sm:text-[28px] font-extrabold text-slate-900 leading-snug mt-2 mb-3">
                    전세 만기 전, 보증금 지키는 필수 특약 4가지 총정리
                  </h3>
                  <p className="text-sm text-slate-500 font-medium mb-6">부동산 전문 에디토리얼 · 1,850자 · 상담 CTA 포함</p>
                  <h4 className="text-sm font-extrabold text-slate-900 mb-2">만기 3개월 전, 이 네 줄을 계약서에 넣으세요</h4>
                  <p className="text-sm text-slate-600 leading-relaxed mb-5">
                    매매가만 보고 계약을 밀어붙이면, 이사 당일 보증금이 묶입니다. 을구 근저당과 보증보험 반려 조항을
                    특약으로 고정해야 협상력이 생깁니다.
                  </p>
                  <ul className="space-y-2.5">
                    {[
                      '등기부등본 을구 — 선순위 채권이 보증금보다 큰지 계산',
                      '보증보험 반려 시 계약 무효 · 계약금 반환 특약',
                      '전세 만기 2개월 전 갱신/반환 의사 서면 통지',
                      '이사 당일 잔금과 열쇠 교환을 동시 이행으로 명시',
                    ].map((item) => (
                      <li key={item} className="flex gap-2.5 text-sm text-slate-700">
                        <span className="mt-0.5 h-5 w-5 shrink-0 rounded-md bg-indigo-600 text-white text-[10px] font-extrabold flex items-center justify-center">✓</span>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
              <div className="lg:col-span-2 space-y-4">
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">검색 SEO 점수</p>
                  <p className="text-4xl font-extrabold text-indigo-600 mt-1 tabular-nums">98<span className="text-lg text-slate-400">점</span></p>
                  <div className="mt-3 h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full w-[98%] bg-indigo-600 rounded-full" />
                  </div>
                  <p className="text-xs text-slate-500 mt-2">제목 · H2 · 체크리스트 · 내부링크 구조 자동 배치</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">본문 자동 작성</p>
                  <p className="text-3xl font-extrabold text-slate-900 mt-1 tabular-nums">1,850자</p>
                  <p className="text-xs text-slate-500 mt-2 leading-relaxed">도입 공감 → 기준 정리 → 실전 체크리스트 → 브랜드 소개 흐름</p>
                </div>
                <div className="bg-indigo-600 rounded-2xl shadow-sm p-5 text-white">
                  <p className="text-[10px] font-bold text-indigo-100 uppercase tracking-wider">상담 CTA 버튼</p>
                  <p className="text-lg font-extrabold mt-1">자동 삽입 완료</p>
                  <div className="mt-4 bg-white text-indigo-700 text-center text-sm font-extrabold py-2.5 rounded-xl">
                    무료 특약 상담 받기
                  </div>
                </div>
              </div>
            </div>
          )}

          {previewTab === 'card' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* 1장 표지 */}
              <CardNewsCover />

              {/* 2장 포인트 1 */}
              <div className="aspect-[4/5] rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-[#FAF7F2] p-4 sm:p-5 flex flex-col">
                <span className="self-start bg-indigo-600 text-white text-[10px] font-extrabold px-2 py-1 rounded-full">CHECK 01</span>
                <h4 className="text-[15px] sm:text-base font-extrabold text-slate-900 leading-snug mt-3">
                  등기부등본 을구,
                  <br />
                  근저당권 설정액 계산법
                </h4>
                <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">선순위 채권이 보증금보다 크면 반환 순위가 밀립니다.</p>
                <div className="flex-1 flex flex-col justify-center py-3">
                  <div className="flex justify-between text-[10px] font-extrabold mb-1.5">
                    <span className="text-rose-600">근저당 75%</span>
                    <span className="text-indigo-600">여유 담보 25%</span>
                  </div>
                  <div className="h-3 rounded-full overflow-hidden flex bg-slate-200">
                    <div className="w-[75%] bg-rose-500" />
                    <div className="w-[25%] bg-indigo-500" />
                  </div>
                  <p className="mt-2 text-[10px] font-bold text-slate-600 bg-white/80 border border-slate-200 rounded-lg px-2.5 py-1.5">
                    안전 기준: 시세의 70% 이하
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-1.5">
                  <div className="flex justify-between text-[11px] font-bold">
                    <span className="text-slate-500">보증금</span>
                    <span className="text-slate-900 tabular-nums">2.4억</span>
                  </div>
                  <div className="flex justify-between text-[11px] font-bold">
                    <span className="text-slate-500">을구 근저당</span>
                    <span className="text-rose-600 tabular-nums">1.8억</span>
                  </div>
                  <div className="h-px bg-slate-100" />
                  <div className="flex justify-between text-[11px] font-extrabold">
                    <span className="text-indigo-600">여유 담보</span>
                    <span className="text-indigo-600 tabular-nums">0.6억</span>
                  </div>
                </div>
              </div>

              {/* 3장 포인트 2 */}
              <div className="aspect-[4/5] rounded-2xl overflow-hidden border-2 border-indigo-600 shadow-sm bg-indigo-600 p-4 sm:p-5 flex flex-col text-white">
                <span className="self-start bg-white text-indigo-700 text-[10px] font-extrabold px-2 py-1 rounded-full">CHECK 02</span>
                <h4 className="text-[15px] sm:text-base font-extrabold leading-snug mt-3">
                  보증보험 반려 시
                  <br />
                  계약 무효 특약 문구
                </h4>
                <blockquote className="mt-3 flex-1 flex flex-col justify-center bg-white/15 backdrop-blur border border-white/20 rounded-xl p-4">
                  <p className="text-[12px] sm:text-[13px] leading-relaxed font-semibold">
                    “전세보증보험 가입 반려 시 본 계약은 무효로 하며, 임대인은 계약금을 전액 반환한다.”
                  </p>
                  <p className="text-[10px] text-indigo-100 mt-3 font-bold">— 실제 특약 인용 예시</p>
                </blockquote>
              </div>

              {/* 4장 CTA */}
              <div className="aspect-[4/5] rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-white p-4 sm:p-5 flex flex-col">
                <span className="self-center text-[10px] font-extrabold text-indigo-600 tracking-widest uppercase">AI Marketing Team</span>
                <div className="h-10 w-10 rounded-2xl bg-indigo-600 text-white font-extrabold flex items-center justify-center mt-3 mb-3 text-base mx-auto">A</div>
                <h4 className="text-center text-[15px] sm:text-base font-extrabold text-slate-900 leading-snug">
                  무료 체크리스트 PDF
                </h4>
                <ul className="mt-3 flex-1 space-y-2 text-[11px] font-bold text-slate-700">
                  <li className="flex items-start gap-2">
                    <span className="mt-0.5 h-4 w-4 shrink-0 rounded-md bg-indigo-600 text-white text-[9px] font-extrabold flex items-center justify-center">✓</span>
                    등기부등본 확인법
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-0.5 h-4 w-4 shrink-0 rounded-md bg-indigo-600 text-white text-[9px] font-extrabold flex items-center justify-center">✓</span>
                    필수 특약 4종
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="mt-0.5 h-4 w-4 shrink-0 rounded-md bg-indigo-600 text-white text-[9px] font-extrabold flex items-center justify-center">✓</span>
                    잔금일 체크
                  </li>
                </ul>
                <span className="mt-auto w-full bg-indigo-600 text-white text-xs font-extrabold py-2.5 rounded-xl text-center">
                  프로필 링크에서 받기 →
                </span>
              </div>
            </div>
          )}

          {previewTab === 'short' && (
            <div className="grid lg:grid-cols-[minmax(0,280px)_1fr] gap-8 items-start max-w-5xl mx-auto">
              <div className="mx-auto w-[240px] rounded-[2rem] border-[6px] border-slate-200 bg-white shadow-sm overflow-hidden aspect-[9/16] relative">
                <SafePhoto src={INTERIOR_IMG} alt="숏폼 라이프스타일 배경" className="absolute inset-0" />
                <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/10 to-black/55" />
                <div className="absolute top-5 left-3 right-3 text-center">
                  <span className="inline-block bg-yellow-400 text-slate-900 text-[10px] font-extrabold px-2 py-0.5 rounded-full mb-2">HOOK</span>
                  <p className="text-white text-[17px] font-extrabold leading-snug drop-shadow">모르면 보증금 날립니다</p>
                </div>
                <div className="absolute inset-x-3 top-[42%] text-center">
                  <p className="text-white text-sm font-extrabold leading-snug">
                    을구 근저당만 보고도
                    <br />
                    <span className="bg-yellow-400 text-slate-900 px-1.5">계약 무효 특약</span>을
                    <br />
                    넣어야 합니다
                  </p>
                </div>
                <div className="absolute bottom-4 left-3 right-3 space-y-2">
                  <Waveform />
                  <div className="h-1 rounded-full bg-white/25 overflow-hidden">
                    <div className="h-full w-[40%] bg-yellow-400 rounded-full" />
                  </div>
                  <div className="flex justify-between text-[10px] font-bold text-white/90 tabular-nums">
                    <span>00:14</span>
                    <span>00:35</span>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
                  <p className="text-xs font-extrabold text-slate-900 mb-3">8종 한국어 AI 성우</p>
                  <div className="flex flex-wrap gap-2">
                    {VOICE_CHIPS.map((v, idx) => (
                      <button
                        key={v.name}
                        type="button"
                        onClick={() => setShortVoice(idx)}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition ${
                          shortVoice === idx
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
                        }`}
                      >
                        {v.name} · {v.desc}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
                  <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">출력 스펙</p>
                  <p className="text-lg font-extrabold text-slate-900 mt-1">1080×1920 표준 H.264 MP4</p>
                  <p className="text-xs text-slate-500 mt-1">AAC 오디오 · fast-start moov · 릴스 업로드 호환</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
                  <p className="text-[10px] font-bold text-violet-600 uppercase tracking-wider">원클릭 자동 업로드</p>
                  <p className="text-sm font-extrabold text-slate-900 mt-1">인스타 릴스 · 유튜브 쇼츠 · 틱톡</p>
                  <p className="text-xs text-slate-500 mt-1">한 번 생성하면 세 채널 예약 발행까지 이어집니다.</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 업종별 템플릿 갤러리 */}
      <section id="templates" className="py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-8">
            <p className="text-xs font-bold text-indigo-600 tracking-wider uppercase mb-2">Industry Templates</p>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 mb-3">
              업종별 즉시 적용 템플릿
            </h2>
            <p className="text-slate-500 text-sm sm:text-base">내 업종을 고르면, 바로 쓸 수 있는 카드뉴스·숏폼이 깔립니다.</p>
          </div>
          <div className="flex flex-wrap justify-center gap-2 mb-10">
            {INDUSTRIES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setIndustry(item.id)}
                className={`px-4 py-2 rounded-full text-sm font-bold border transition ${
                  industry === item.id
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {TEMPLATES[industry].map((card) => (
              <div key={`${industry}-${card.title}`} className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden group">
                <div className="relative h-44 overflow-hidden bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-600">
                  <TemplateCover src={card.img} alt={card.title} />
                  <span className="absolute top-3 left-3 z-10 bg-white/95 backdrop-blur-sm shadow-sm text-indigo-700 text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                    {card.kind}
                  </span>
                  <p className="absolute bottom-3 left-3 right-3 z-10 text-white text-sm font-extrabold leading-snug">
                    {card.title}
                  </p>
                </div>
                <div className="p-4 flex items-center justify-between gap-2">
                  <p className="text-xs text-slate-500 font-medium">{card.caption}</p>
                  <Link href="/login" className="text-[11px] font-extrabold text-indigo-600 hover:text-indigo-700 whitespace-nowrap">
                    적용 →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 요금제 3단 */}
      <section id="pricing" className="py-20 border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 mb-3">
              합리적인 요금제
            </h2>
            <p className="text-slate-500 text-sm sm:text-base">광고 대행사·정규직 고용 대비 원가를 줄이는 SaaS 패키지입니다.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 flex flex-col">
              <h3 className="text-lg font-bold text-slate-900">Free Trial</h3>
              <p className="text-xs text-slate-500 mt-1 mb-4">체험용 입문</p>
              <p className="text-3xl font-extrabold text-slate-900 mb-6">₩0</p>
              <ul className="space-y-2 text-sm text-slate-600 flex-1 mb-6">
                <li>✓ 월 5회 생성 크레딧</li>
                <li>✓ SEO 가이드 · 카드뉴스</li>
                <li>✓ 데모 대시보드</li>
              </ul>
              <Link href="/login" className="block text-center border border-slate-200 hover:border-indigo-200 font-bold py-2.5 rounded-xl text-sm transition">
                시작하기
              </Link>
            </div>

            <div className="bg-white border-2 border-indigo-600 rounded-2xl shadow-sm p-6 flex flex-col relative">
              <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-indigo-600 text-white text-[10px] font-extrabold px-3 py-1 rounded-full">
                인기 플랜
              </span>
              <h3 className="text-lg font-bold text-slate-900">Starter</h3>
              <p className="text-xs text-slate-500 mt-1 mb-4">1인 창업 · 소기업</p>
              <p className="text-3xl font-extrabold text-slate-900 mb-1">₩49,000<span className="text-sm font-semibold text-slate-400">/월</span></p>
              <ul className="space-y-2 text-sm text-slate-600 flex-1 my-6">
                <li>✓ 월 30세트 생성</li>
                <li>✓ 가이드 블로그 SEO</li>
                <li>✓ Threads · 인스타 카드뉴스</li>
                <li>✓ 네이버 복사 대기열</li>
              </ul>
              <Link href="/login" className="block text-center bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 rounded-xl text-sm transition">
                Starter 시작
              </Link>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 flex flex-col">
              <h3 className="text-lg font-bold text-slate-900">Pro</h3>
              <p className="text-xs text-slate-500 mt-1 mb-4">스케일업 · 숏폼 중심</p>
              <p className="text-3xl font-extrabold text-slate-900 mb-6">₩79,000<span className="text-sm font-semibold text-slate-400">/월</span></p>
              <ul className="space-y-2 text-sm text-slate-600 flex-1 mb-6">
                <li>✓ 월 90세트 생성</li>
                <li>✓ AI 성우 숏폼 합성</li>
                <li>✓ YouTube Shorts · TikTok</li>
                <li>✓ Starter 전체 기능</li>
              </ul>
              <Link href="/login" className="block text-center bg-violet-600 hover:bg-violet-700 text-white font-bold py-2.5 rounded-xl text-sm transition">
                Pro 신청
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-8 sm:p-10 flex flex-col sm:flex-row items-center justify-between gap-6">
            <div>
              <h2 className="text-2xl font-extrabold text-slate-900 mb-2">지금 바로 AI 마케팅 팀을 배정하세요</h2>
              <p className="text-sm text-slate-500">가입 후 프로필만 입력하면 첫 콘텐츠 파이프라인을 바로 돌릴 수 있습니다.</p>
            </div>
            <Link
              href="/login"
              className="shrink-0 bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-6 py-3.5 rounded-xl transition whitespace-nowrap"
            >
              무료로 시작하기 →
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-10 text-slate-500 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© 2026 AI Marketing Team. All rights reserved.</p>
          <div className="flex gap-5">
            <Link href="/legal/terms" className="hover:text-indigo-600 transition">이용약관</Link>
            <Link href="/legal/privacy" className="hover:text-indigo-600 transition">개인정보처리방침</Link>
            <Link href="/legal/refund" className="hover:text-indigo-600 transition">환불규정</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
