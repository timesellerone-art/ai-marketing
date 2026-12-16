import React from 'react';
import Link from 'next/link';

/**
 * 상용 자율 홍보 멀티 에이전트 서비스 소개 랜딩 페이지
 */
export default function LandingPage() {
  return (
    <div className="bg-slate-900 text-slate-100 min-h-screen font-sans selection:bg-indigo-500 selection:text-white">
      {/* GNB */}
      <header className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-2xl font-extrabold bg-gradient-to-r from-indigo-400 via-violet-400 to-pink-400 bg-clip-text text-transparent">
              AI Marketing Team
            </span>
            <span className="bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
              SaaS Beta
            </span>
          </div>
          <nav className="hidden md:flex items-center gap-8 text-sm font-semibold text-slate-300">
            <a href="#features" className="hover:text-white transition">에이전트 원리</a>
            <a href="#pricing" className="hover:text-white transition">요금제 안내</a>
          </nav>
          <div className="flex items-center gap-4">
            <Link
              href="/login"
              className="text-sm font-bold text-slate-300 hover:text-white transition"
            >
              로그인
            </Link>
            <Link
              href="/login"
              className="bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold px-5 py-2.5 rounded-xl shadow-lg shadow-indigo-600/20 transition active:scale-95"
            >
              무료 체험 시작하기
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden py-24 sm:py-32 bg-slate-950">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(99,102,241,0.15),transparent_50%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_80%,rgba(168,85,247,0.12),transparent_40%)]" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center relative z-10">
          <span className="bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-xs sm:text-sm font-bold px-4 py-1.5 rounded-full uppercase tracking-wider mb-6 inline-block">
            🚀 1인 기업 및 소상공인을 위한 자율 마케팅 아웃소싱
          </span>
          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-white mb-8 leading-tight">
            내 브랜드의 홍보를 담당하는<br />
            <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
              24시간 AI 마케팅 부서
            </span>
          </h1>
          <p className="max-w-3xl mx-auto text-base sm:text-xl text-slate-400 leading-relaxed mb-12">
            매일 아침 카피라이팅 기획부터, 고해상도 카드뉴스 동적 생성, 30초 숏폼 (AI 성우 음성·자막 자동 영상) 대본 집필, 자체 가이드 검색 색인(pSEO) 및 SNS 계정 배포까지. 4대 마케팅 에이전트 협업 체계가 완벽히 자율 구동됩니다.
          </p>
          <div className="flex flex-col sm:flex-row justify-center items-center gap-4">
            <Link
              href="/login"
              className="w-full sm:w-auto bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white font-bold px-8 py-4 rounded-xl text-lg shadow-xl shadow-indigo-500/15 transition active:scale-95 text-center"
            >
              5회 무료 크레딧 받기
            </Link>
            <a
              href="#features"
              className="w-full sm:w-auto border border-slate-700 hover:border-slate-500 hover:bg-slate-900 text-slate-300 hover:text-white font-bold px-8 py-4 rounded-xl text-lg transition text-center"
            >
              작동 원리 보기
            </a>
          </div>
        </div>
      </section>

      {/* 4대 에이전트 작동 원리 */}
      <section id="features" className="py-24 border-t border-slate-800 bg-slate-900 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white mb-4">
              4대 멀티 에이전트 협업 파이프라인
            </h2>
            <p className="text-lg text-slate-400 max-w-2xl mx-auto">
              단순한 텍스트 챗봇이 아닙니다. 에이전트들이 비동기 파이프라인 상에서 순차 피드백을 교환하며 완성형 원고를 뽑아냅니다.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {/* Agent 1 */}
            <div className="bg-slate-950 p-8 rounded-2xl border border-slate-800/80 hover:border-indigo-500/30 transition">
              <span className="text-3xl mb-4 block">🔍</span>
              <span className="text-xs font-bold text-indigo-400 uppercase tracking-widest block mb-1">Agent 1</span>
              <h3 className="text-xl font-bold text-white mb-3">트렌드 및 주제 분석</h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                워크스페이스별 업종 정보와 과거 발행한 30개 홍보글 이력을 추적하여, 중복이나 지루함을 유발하지 않는 가장 참신하고 유의미한 키워드와 영문 슬러그를 매일 자동 발굴합니다.
              </p>
            </div>

            {/* Agent 2 */}
            <div className="bg-slate-950 p-8 rounded-2xl border border-slate-800/80 hover:border-violet-500/30 transition">
              <span className="text-3xl mb-4 block">✍️</span>
              <span className="text-xs font-bold text-violet-400 uppercase tracking-widest block mb-1">Agent 2</span>
              <h3 className="text-xl font-bold text-white mb-3">옴니채널 카피라이터</h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                사례경고형, 체크리스트형, Q&A형, 실제후기형 등 4대 톤앤매너 로테이션에 기반해 SEO 블로그, Threads 피드, 인스타 카드뉴스 텍스트, 숏폼 나레이션 대본을 동시 집필합니다.
              </p>
            </div>

            {/* Agent 3 */}
            <div className="bg-slate-950 p-8 rounded-2xl border border-slate-800/80 hover:border-pink-500/30 transition">
              <span className="text-3xl mb-4 block">⚖️</span>
              <span className="text-xs font-bold text-pink-400 uppercase tracking-widest block mb-1">Agent 3</span>
              <h3 className="text-xl font-bold text-white mb-3">엄격한 비평가 검수</h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                설정된 금칙어, AI 특유의 기계식 말투("~에 대해 알아봅시다")를 기계식 하드 검증 및 링귀스틱 분석으로 감점 채점하여, 80점 미만 시 사유와 함께 복수(최대 2회) 재수정을 명령합니다.
              </p>
            </div>

            {/* Agent 4 */}
            <div className="bg-slate-950 p-8 rounded-2xl border border-slate-800/80 hover:border-emerald-500/30 transition">
              <span className="text-3xl mb-4 block">🎨</span>
              <span className="text-xs font-bold text-emerald-400 uppercase tracking-widest block mb-1">Agent 4</span>
              <h3 className="text-xl font-bold text-white mb-3">미디어 생산 및 배포</h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                기획된 텍스트를 `@vercel/og` 동적 그래픽 엔진으로 1080x1350 캐러셀 이미지로 인스턴트 드로잉 및 업로드하고, 예약 시간이 도래하면 Threads, Instagram 등으로 자율 발행을 완료합니다.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 요금제 섹션 */}
      <section id="pricing" className="py-24 border-t border-slate-800 bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white mb-4">
              합리적인 마케팅 요금제
            </h2>
            <p className="text-lg text-slate-400 max-w-xl mx-auto">
              비싼 광고 대행사나 정규직 고용 대비 원가를 대폭 경감하는 스마트한 SaaS 패키지입니다.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 max-w-4xl mx-auto gap-8">
            {/* Starter */}
            <div className="bg-slate-900 rounded-2xl border border-slate-800 p-8 flex flex-col justify-between hover:border-slate-700 transition">
              <div>
                <h3 className="text-2xl font-bold text-white mb-2">Starter</h3>
                <p className="text-sm text-slate-400 mb-6">1인 개발자, 프리랜서 및 소기업 입문에 적합</p>
                <div className="flex items-baseline gap-1 mb-8">
                  <span className="text-4xl sm:text-5xl font-extrabold text-white">₩49,000</span>
                  <span className="text-sm text-slate-400">/ 월</span>
                </div>
                <ul className="space-y-4 text-sm text-slate-300 border-t border-slate-800 pt-6">
                  <li className="flex items-center gap-3">
                    <span className="text-indigo-400">✓</span> 월 30개 세트 생성 (매일 1회 정시 자율 가동)
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="text-indigo-400">✓</span> 자체 고품질 가이드 블로그 게재 (SEO 색인 지원)
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="text-indigo-400">✓</span> Threads 메인 원고 및 첫 댓글 링크 자동 게시
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="text-indigo-400">✓</span> Instagram 고해상도 카드뉴스 캐러셀 발행
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="text-indigo-400">✓</span> 네이버 블로그/카페용 복사 대기열 제공
                  </li>
                </ul>
              </div>
              <div className="mt-8">
                <Link
                  href="/login"
                  className="block w-full text-center bg-slate-800 hover:bg-slate-700 text-white font-bold py-3 rounded-xl transition"
                >
                  시작하기
                </Link>
              </div>
            </div>

            {/* Pro */}
            <div className="bg-gradient-to-b from-indigo-950/50 to-slate-900 rounded-2xl border-2 border-indigo-500 p-8 flex flex-col justify-between relative shadow-xl shadow-indigo-500/5">
              <span className="absolute top-0 right-8 -translate-y-1/2 bg-indigo-500 text-white text-[11px] font-bold tracking-wider uppercase px-3 py-1 rounded-full">
                Most Popular
              </span>
              <div>
                <h3 className="text-2xl font-bold text-white mb-2">Pro</h3>
                <p className="text-sm text-slate-400 mb-6">멀티 브랜드 스케일업 및 적극적인 홍보가 필요한 조직</p>
                <div className="flex items-baseline gap-1 mb-8">
                  <span className="text-4xl sm:text-5xl font-extrabold text-white">₩79,000</span>
                  <span className="text-sm text-slate-400">/ 월</span>
                </div>
                <ul className="space-y-4 text-sm text-slate-300 border-t border-slate-800/80 pt-6">
                  <li className="flex items-center gap-3">
                    <span className="text-indigo-400">✓</span> **월 90개 세트 생성** (하루 3회 파격 자율 가동)
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="text-indigo-400">✓</span> Starter의 모든 블로그 및 카드뉴스 기능 탑재
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="text-indigo-400">✓</span> **경량 TTS 음성 합성 시스템 지원**
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="text-indigo-400">✓</span> **30초 숏폼 (AI 성우 음성·자막 자동 영상) 자동 합성 및 배포**
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="text-indigo-400">✓</span> YouTube Data API v3(Shorts) 연계 배포
                  </li>
                  <li className="flex items-center gap-3">
                    <span className="text-indigo-400">✓</span> TikTok Content Posting API 연계 배포
                  </li>
                </ul>
              </div>
              <div className="mt-8">
                <Link
                  href="/login"
                  className="block w-full text-center bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 rounded-xl transition shadow-lg shadow-indigo-600/10"
                >
                  Pro 체험 신청하기
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 푸터 */}
      <footer className="border-t border-slate-800 bg-slate-950 py-12 text-slate-500 text-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <p>© 2026 AI Marketing Team. All rights reserved.</p>
          <div className="flex gap-6">
            <Link href="/legal/terms" className="hover:text-slate-400 transition">
              서비스 이용약관
            </Link>
            <Link href="/legal/privacy" className="hover:text-slate-400 transition">
              개인정보 처리방침
            </Link>
            <Link href="/legal/refund" className="hover:text-slate-400 transition">
              취소 및 환불규정
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
