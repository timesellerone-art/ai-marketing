'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Supabase Auth 연동 및 간편 데모 체험용 로그인 페이지
 */
export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    // 실제 서비스에서는 Supabase Auth 클라이언트를 연동합니다.
    // 데모 체험 편의를 위해 mock 인증 및 분기 스위칭을 제공합니다.
    try {
      // 1초 대기 효과
      await new Promise((resolve) => setTimeout(resolve, 800));

      // 가상의 세션을 임시 쿠키에 마킹하고, 온보딩 혹은 대시보드로 라우팅 (미들웨어 허가)
      document.cookie = 'sb-demo-auth-token=demo_access_granted; path=/; max-age=604800; SameSite=Lax';

      if (email === 'new@user.com') {
        // 신규 유저는 온보딩으로 이동
        router.push('/onboarding?owner_id=00000000-0000-0000-0000-000000000002');
      } else {
        // 기존 데모 유저는 대시보드로 즉각 이동
        router.push('/dashboard');
      }
    } catch (err: any) {
      setError('로그인 실패: 이메일 또는 비밀번호를 다시 확인하세요.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoAccess = () => {
    setLoading(true);
    // 60분간 유효한 데모 세션 쿠키를 세팅하여 미들웨어를 통과하도록 설계
    document.cookie = 'sb-demo-auth-token=demo_access_granted; path=/; max-age=604800; SameSite=Lax';
    setTimeout(() => {
      // 데모 계정 즉시 대시보드 진입
      router.push('/dashboard');
    }, 500);
  };

  return (
    <div className="bg-slate-950 text-slate-100 min-h-screen flex items-center justify-center font-sans px-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(99,102,241,0.1),transparent_70%)]" />

      <div className="max-w-md w-full bg-slate-900 border border-slate-800 p-8 rounded-3xl shadow-xl relative z-10">
        <div className="text-center mb-8">
          <span className="text-sm font-extrabold text-indigo-400 block mb-2">AI Marketing Team SaaS</span>
          <h1 className="text-3xl font-extrabold text-white mb-2">로그인</h1>
          <p className="text-sm text-slate-400">계정에 로그인하거나 데모로 즉시 시작해 보세요.</p>
        </div>

        {error && (
          <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 p-4 rounded-xl text-sm mb-6 text-center">
            ⚠️ {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-5 mb-6">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              이메일 주소
            </label>
            <input
              type="email"
              required
              placeholder="demo@brand.com 또는 new@user.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl px-4 py-3.5 text-slate-100 placeholder-slate-600 focus:outline-none transition"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              비밀번호
            </label>
            <input
              type="password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 focus:border-indigo-500 rounded-xl px-4 py-3.5 text-slate-100 placeholder-slate-600 focus:outline-none transition"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3.5 rounded-xl transition shadow-lg shadow-indigo-600/15 active:scale-95 disabled:opacity-50 disabled:pointer-events-none"
          >
            {loading ? '인증 확인 중...' : '계정 로그인'}
          </button>
        </form>

        <div className="relative flex py-3 items-center">
          <div className="flex-grow border-t border-slate-800"></div>
          <span className="flex-shrink mx-4 text-xs font-bold text-slate-500 uppercase tracking-widest">
            또는 데모 즉시 체험
          </span>
          <div className="flex-grow border-t border-slate-800"></div>
        </div>

        <button
          onClick={handleDemoAccess}
          disabled={loading}
          className="w-full mt-4 border border-slate-800 hover:border-slate-600 hover:bg-slate-800/40 text-slate-300 hover:text-white font-bold py-3.5 rounded-xl transition flex items-center justify-center gap-2"
        >
          ✨ 로그인 없이 데모 대시보드 바로 가기 &rarr;
        </button>

        <p className="text-center text-xs text-slate-500 mt-6 leading-relaxed">
          가상 유저 이메일(`new@user.com`) 입력 시<br />
          신규 브랜드 온보딩 폼 단계로 이동합니다.
        </p>
      </div>
    </div>
  );
}
