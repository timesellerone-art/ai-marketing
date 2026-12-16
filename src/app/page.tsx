'use client';

import React, { useState } from 'react';
import Link from 'next/link';

/**
 * 클링크형 화이트 + 로열 인디고 B2B SaaS 랜딩
 */
export default function LandingPage() {
  const [previewTab, setPreviewTab] = useState<'blog' | 'card' | 'short'>('blog');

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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 relative z-10 grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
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

          {/* 우측 목업 카드 스택 */}
          <div className="relative grid gap-4 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 sm:col-span-1">
              <span className="text-[10px] font-bold text-violet-600 uppercase tracking-wider">SEO Blog</span>
              <div className="mt-3 space-y-2">
                <div className="h-2.5 w-4/5 bg-slate-200 rounded" />
                <div className="h-2 w-full bg-slate-100 rounded" />
                <div className="h-2 w-5/6 bg-slate-100 rounded" />
                <div className="h-2 w-3/4 bg-slate-100 rounded" />
                <div className="mt-4 h-16 bg-indigo-50 border border-indigo-100 rounded-xl" />
              </div>
              <p className="text-[11px] text-slate-500 mt-3 font-medium">검색 유입용 가이드 글</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4">
              <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">Card News</span>
              <div className="mt-3 aspect-square rounded-xl bg-gradient-to-br from-indigo-50 to-violet-50 border border-slate-100 flex items-center justify-center">
                <div className="text-center px-3">
                  <p className="text-xs font-extrabold text-slate-800">4~5장 슬라이드</p>
                  <p className="text-[10px] text-slate-500 mt-1">1080×1350</p>
                </div>
              </div>
              <p className="text-[11px] text-slate-500 mt-3 font-medium">인스타 캐러셀</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-4 flex flex-col">
              <span className="text-[10px] font-bold text-violet-600 uppercase tracking-wider">Shorts 9:16</span>
              <div className="mt-3 mx-auto w-24 aspect-[9/16] rounded-xl bg-slate-900 border border-slate-800 shadow-sm flex items-end justify-center pb-3">
                <span className="text-[9px] text-white/80 font-bold">AI 성우 · 자막</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-3 font-medium text-center">쇼츠·릴스·틱톡</p>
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
            <p className="text-slate-500 text-sm sm:text-base">한 번의 파이프라인으로 나오는 결과물 형태입니다.</p>
          </div>
          <div className="flex justify-center gap-2 mb-8">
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
          <div className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-2xl shadow-sm p-6 sm:p-8 min-h-[220px]">
            {previewTab === 'blog' && (
              <div className="space-y-3">
                <span className="text-[10px] font-bold text-indigo-600 uppercase">Guide Article</span>
                <h3 className="text-xl font-extrabold text-slate-900">전세 만기 전, 꼭 확인해야 할 특약 체크리스트</h3>
                <p className="text-sm text-slate-500 leading-relaxed">
                  도입부 공감 → 핵심 기준 정리 → 실전 체크리스트 → 자연스러운 브랜드 소개 → CTA 구조로, 검색 유입에 맞춘 1,500자 이상 원고가 자동 생성됩니다.
                </p>
              </div>
            )}
            {previewTab === 'card' && (
              <div className="grid grid-cols-4 gap-3">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="aspect-[4/5] rounded-xl border border-slate-200 bg-gradient-to-b from-slate-50 to-indigo-50 flex items-center justify-center">
                    <span className="text-xs font-bold text-slate-500">{n}장</span>
                  </div>
                ))}
              </div>
            )}
            {previewTab === 'short' && (
              <div className="flex justify-center">
                <div className="w-40 aspect-[9/16] rounded-2xl border border-slate-200 bg-slate-900 shadow-sm flex flex-col items-center justify-between py-6 px-3">
                  <span className="text-[10px] bg-yellow-400 text-slate-900 font-extrabold px-2 py-0.5 rounded-full">브랜드명</span>
                  <p className="text-white text-xs font-bold text-center leading-snug">핵심 카피 2줄</p>
                  <p className="text-[10px] text-white/80">하단 자막 · AI 성우</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 요금제 3단 */}
      <section id="pricing" className="py-20">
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
