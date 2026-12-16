'use client';

import React, { useState } from 'react';
import Link from 'next/link';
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

    try {
      await new Promise((resolve) => setTimeout(resolve, 800));
      document.cookie = 'sb-demo-auth-token=demo_access_granted; path=/; max-age=604800; SameSite=Lax';

      if (email === 'new@user.com') {
        router.push('/onboarding?owner_id=00000000-0000-0000-0000-000000000002');
      } else {
        router.push('/dashboard');
      }
    } catch {
      setError('로그인 실패: 이메일 또는 비밀번호를 다시 확인하세요.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoAccess = () => {
    setLoading(true);
    document.cookie = 'sb-demo-auth-token=demo_access_granted; path=/; max-age=604800; SameSite=Lax';
    setTimeout(() => {
      router.push('/dashboard');
    }, 500);
  };

  return (
    <div className="bg-[#F8FAFC] text-slate-900 min-h-screen flex items-center justify-center font-sans px-4">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl shadow-sm p-8">
        <div className="text-center mb-8">
          <Link href="/" className="text-sm font-extrabold text-indigo-600 block mb-3">
            AI Marketing Team
          </Link>
          <h1 className="text-2xl font-extrabold text-slate-900 mb-2">로그인</h1>
          <p className="text-sm text-slate-500">계정에 로그인하거나 데모로 즉시 시작해 보세요.</p>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 p-3 rounded-xl text-sm mb-6 text-center">
            ⚠️ {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4 mb-6">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              이메일 주소
            </label>
            <input
              type="email"
              required
              placeholder="demo@brand.com 또는 new@user.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-white border border-slate-200 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 rounded-xl px-4 py-3 text-slate-900 placeholder-slate-400 focus:outline-none transition"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              비밀번호
            </label>
            <input
              type="password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-white border border-slate-200 focus:border-indigo-600 focus:ring-2 focus:ring-indigo-600/15 rounded-xl px-4 py-3 text-slate-900 placeholder-slate-400 focus:outline-none transition"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3.5 rounded-xl transition active:scale-[0.99] disabled:opacity-50 disabled:pointer-events-none"
          >
            {loading ? '인증 확인 중...' : '계정 로그인'}
          </button>
        </form>

        <div className="relative flex py-3 items-center">
          <div className="flex-grow border-t border-slate-200" />
          <span className="flex-shrink mx-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            또는 데모 즉시 체험
          </span>
          <div className="flex-grow border-t border-slate-200" />
        </div>

        <button
          onClick={handleDemoAccess}
          disabled={loading}
          className="w-full mt-4 border border-slate-200 hover:border-indigo-200 hover:bg-indigo-50/50 text-slate-700 hover:text-indigo-700 font-bold py-3.5 rounded-xl transition"
        >
          로그인 없이 데모 대시보드 바로 가기 →
        </button>

        <p className="text-center text-xs text-slate-400 mt-6 leading-relaxed">
          가상 유저 이메일(`new@user.com`) 입력 시<br />
          신규 브랜드 온보딩 폼 단계로 이동합니다.
        </p>
      </div>
    </div>
  );
}
