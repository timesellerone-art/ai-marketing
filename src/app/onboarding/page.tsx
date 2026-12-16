'use client';

import React, { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createWorkspaceOnboarding } from '../dashboard/actions';

/**
 * 신규 고객사 워크스페이스 생성 온보딩 페이지 (Suspense 래퍼)
 */
export default function OnboardingPage() {
  return (
    <Suspense fallback={
      <div className="bg-[#F8FAFC] text-slate-900 min-h-screen flex items-center justify-center font-sans">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-600 mx-auto mb-4"></div>
          <p className="text-slate-500 text-sm font-medium">온보딩 페이지를 불러오는 중입니다...</p>
        </div>
      </div>
    }>
      <OnboardingForm />
    </Suspense>
  );
}

function OnboardingForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  
  const ownerId = searchParams.get('owner_id') || '00000000-0000-0000-0000-000000000002';

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [industry, setIndustry] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [targetUrl, setTargetUrl] = useState('');
  const [valueProposition, setValueProposition] = useState('');
  const [forbiddenInput, setForbiddenInput] = useState('');
  const [cardTheme, setCardTheme] = useState<'modern_dark' | 'clean_light' | 'emerald_pro' | 'warm_editorial'>('modern_dark');
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const forbiddenWords = forbiddenInput
      .split(/[,|\n]+/)
      .map((w) => w.trim())
      .filter((w) => w.length > 0);

    if (!/^[a-z0-9-]+$/.test(slug)) {
      setError('영문 주소(Slug)는 오직 영문 소문자, 숫자, 하이픈(-) 조합만 가능합니다.');
      setLoading(false);
      return;
    }

    try {
      const result = await createWorkspaceOnboarding({
        ownerId,
        name,
        slug,
        industry,
        targetAudience,
        targetUrl,
        valueProposition,
        forbiddenWords,
        cardTheme,
      });

      if (result.success) {
        console.log('[ONBOARDING SUCCESS] Workspace registered:', result.workspaceId);
        router.push(`/dashboard?workspace_id=${result.workspaceId}`);
      } else {
        setError(result.error || '워크스페이스 생성 중 알 수 없는 오류가 발생했습니다.');
      }
    } catch (err: any) {
      setError(err.message || '네트워크 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const fieldClass =
    'w-full bg-white border border-slate-200 focus:ring-2 focus:ring-indigo-600/15 focus:border-indigo-600 focus:outline-none rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-400 transition';

  return (
    <div className="bg-[#F8FAFC] text-slate-900 min-h-screen py-8 px-4 sm:px-6 lg:px-8 font-sans flex items-center justify-center">
      <div className="max-w-2xl w-full bg-white border border-slate-200 rounded-2xl shadow-sm p-6 sm:p-8">
        <div className="text-center mb-6">
          <span className="text-[10px] font-extrabold text-indigo-600 uppercase tracking-widest block mb-1.5">Onboarding</span>
          <h1 className="text-xl font-bold text-slate-900 mb-1">내 서비스 정보 입력</h1>
          <p className="text-xs text-slate-500">
            홍보할 서비스의 기본 정보만 간단히 적어주세요.
          </p>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 p-3 rounded-xl text-xs mb-4 text-center">
            ⚠️ {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">서비스(가게) 이름</label>
              <input type="text" required placeholder="예: 오브라, 당근마켓" value={name} onChange={(e) => setName(e.target.value)} className={fieldClass} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">영문 별명 (영어 소문자/숫자/하이픈만)</label>
              <input type="text" required placeholder="예: code-craft" value={slug} onChange={(e) => setSlug(e.target.value)} className={`${fieldClass} font-mono`} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">분야 / 업종</label>
              <input type="text" required placeholder="예: 무료 AI 생활 비서, 디저트 카페" value={industry} onChange={(e) => setIndustry(e.target.value)} className={fieldClass} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">연결할 사이트 주소 (링크)</label>
              <input type="url" required placeholder="예: https://example.com" value={targetUrl} onChange={(e) => setTargetUrl(e.target.value)} className={fieldClass} />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">누구에게 홍보할까요? (주요 타겟층)</label>
            <input type="text" required placeholder="예: 이사를 앞둔 직장인, 30대 육아맘" value={targetAudience} onChange={(e) => setTargetAudience(e.target.value)} className={fieldClass} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">우리 서비스만의 장점 (핵심 특징)</label>
              <textarea required rows={2} placeholder="예: 가입 없이 고지서 사진만 올리면 3초 만에 핵심 조건을 무료로 요약해 드립니다." value={valueProposition} onChange={(e) => setValueProposition(e.target.value)} className={`${fieldClass} resize-none leading-relaxed h-[68px]`} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">글에 쓰면 안 되는 단어 (금칙어)</label>
              <textarea rows={2} placeholder="예: 무조건, 100% 보장, 최고의" value={forbiddenInput} onChange={(e) => setForbiddenInput(e.target.value)} className={`${fieldClass} resize-none leading-relaxed h-[68px]`} />
            </div>
          </div>
          <span className="text-[10px] text-slate-400 block leading-none">
            * 입력하신 금지 단어가 글에 포함될 경우 마케팅 에이전트 비평가가 자동 수정 및 검수를 통제합니다.
          </span>

          <div className="pt-1">
            <label className="block text-xs font-semibold text-slate-700 mb-2">카드뉴스 브랜드 디자인 테마</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {([
                { id: 'modern_dark' as const, en: 'Modern Dark', ko: '모던 다크' },
                { id: 'clean_light' as const, en: 'Clean Light', ko: '미니멀 라이트' },
                { id: 'emerald_pro' as const, en: 'Emerald Pro', ko: '에메랄드 프로' },
                { id: 'warm_editorial' as const, en: 'Warm Editorial', ko: '클래식 웜북톤' },
              ]).map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => setCardTheme(theme.id)}
                  className={`p-2 rounded-xl border flex flex-col justify-center items-center h-12 transition cursor-pointer ${
                    cardTheme === theme.id
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 bg-white hover:border-slate-300 text-slate-700'
                  }`}
                >
                  <span className={`text-[8px] font-bold uppercase tracking-wider ${cardTheme === theme.id ? 'text-indigo-600' : 'text-slate-400'}`}>{theme.en}</span>
                  <span className="text-[10px] font-bold mt-0.5">{theme.ko}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-xl transition shadow-sm active:scale-[0.99] disabled:opacity-50 disabled:pointer-events-none text-sm text-center cursor-pointer min-h-[48px] flex items-center justify-center"
            >
              {loading ? '브랜드 분석 및 가상 소셜 연동 중...' : '저장하고 시작하기 →'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
