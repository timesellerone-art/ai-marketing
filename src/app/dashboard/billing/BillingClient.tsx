'use client';

import React, { useState } from 'react';
import { updateWorkspacePlan } from '../actions';
import type { Workspace } from '../../../lib/marketing/types';
import AIChatWidget from '../AIChatWidget';
import { CreditCard, ShieldCheck, HelpCircle, Check, Info } from 'lucide-react';

interface BillingClientProps {
  workspace: Workspace;
}

export default function BillingClient({ workspace }: BillingClientProps) {
  const [currentPlan, setCurrentPlan] = useState(workspace.plan_tier);
  const [loading, setLoading] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // 토스페이먼츠 시뮬레이션 카드 상태
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [cardPassword, setCardPassword] = useState('');
  const [isCardConnected, setIsCardConnected] = useState(false);

  // 1. 플랜 변경 Action 수행
  const handlePlanChange = async (plan: 'starter' | 'pro') => {
    if (plan === currentPlan) return;
    if (!confirm(`${plan === 'pro' ? 'Pro (월 79,900원)' : 'Starter (월 49,000원)'} 플랜으로 변경하시겠습니까?`)) return;

    setLoading(plan);
    setErrorMsg(null);
    setSuccessMsg(null);

    const result = await updateWorkspacePlan(workspace.id, plan);
    if (result.success) {
      setCurrentPlan(plan);
      setSuccessMsg(`${plan === 'pro' ? 'Pro' : 'Starter'} 플랜으로 정상 구독 변경 처리되었습니다. 크레딧 한도가 리셋되었습니다!`);
    } else {
      setErrorMsg(result.error || '구독 플랜 변경 중 실패했습니다.');
    }
    setLoading(null);
  };

  // 2. 토스페이먼츠 가상 빌링키 등록 시뮬레이터
  const handleTossBillingSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading('toss');
    setErrorMsg(null);
    setSuccessMsg(null);

    // 1.5초 로딩 효과 (토스페이먼츠 SDK 빌링키 창이 떴다 닫히는 느낌 연출)
    await new Promise((resolve) => setTimeout(resolve, 1200));

    setIsCardConnected(true);
    setSuccessMsg('토스페이먼츠 안전 결제 모듈을 통해 정기결제 수단(빌링키) 등록이 성공적으로 완료되었습니다.');
    setLoading(null);
  };

  return (
    <div className="space-y-6">
      {/* 알림 메시지 */}
      {successMsg && (
        <div className="bg-indigo-50 border border-indigo-200 text-indigo-800 p-3.5 rounded-lg text-xs text-center">
          🎉 {successMsg}
        </div>
      )}
      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 p-3.5 rounded-lg text-xs text-center">
          ⚠️ {errorMsg}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">현재 구독 플랜</p>
            <h3 className="text-lg font-extrabold text-slate-900 mt-0.5">
              {currentPlan === 'pro' ? 'Pro' : currentPlan === 'starter' ? 'Starter' : 'Free Trial'}
            </h3>
          </div>
          <span className="bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold px-2.5 py-1 rounded-full uppercase">
            {workspace.name}
          </span>
        </div>
        <div>
          <div className="flex justify-between text-xs text-slate-600 mb-1.5">
            <span>이달 크레딧 {workspace.used_credits} / {workspace.monthly_credits}회</span>
            <span className="text-indigo-600 font-bold">
              {Math.round((workspace.used_credits / workspace.monthly_credits) * 100)}% 사용
            </span>
          </div>
          <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
            <div
              className="bg-indigo-600 h-full rounded-full transition-all duration-500"
              style={{ width: `${Math.min(100, (workspace.used_credits / workspace.monthly_credits) * 100)}%` }}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* 플랜 스펙 및 가로비교 그리드 */}
        <div className="lg:col-span-2 space-y-4">
          {/* 플랜 목록 카드 3종 */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Free Trial */}
            <div className={`p-5 rounded-2xl border flex flex-col justify-between min-h-[340px] shadow-sm ${
              currentPlan === 'free_trial'
                ? 'bg-white border-2 border-indigo-600'
                : 'bg-white border-slate-200'
            }`}>
              <div>
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Free Trial</h3>
                    <span className="text-[10px] text-slate-400">체험용 입문</span>
                  </div>
                  {currentPlan === 'free_trial' && (
                    <span className="bg-indigo-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded uppercase">
                      구독 중
                    </span>
                  )}
                </div>
                <div className="text-2xl font-bold text-slate-900 mb-4 tabular-nums">
                  ₩0 <span className="text-xs font-normal text-slate-400">/ 월</span>
                </div>
                <ul className="space-y-2 text-[11px] text-slate-500 border-t border-slate-100 pt-3.5">
                  <li className="flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                    <span>월 5회 생성 크레딧</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                    <span>SEO 가이드 · 카드뉴스</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                    <span>데모 대시보드</span>
                  </li>
                </ul>
              </div>
              <div className="pt-3">
                <button disabled className="w-full bg-slate-100 text-slate-400 text-xs font-bold py-2.5 rounded-xl cursor-not-allowed border border-slate-200/50">
                  {currentPlan === 'free_trial' ? '현재 이용 중인 플랜' : '체험 전용 플랜'}
                </button>
              </div>
            </div>

            {/* Starter Plan Card */}
            <div className="p-5 rounded-2xl border-2 border-indigo-600 flex flex-col justify-between min-h-[340px] relative shadow-sm bg-white">
              <span className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-indigo-600 text-white text-[9px] font-extrabold tracking-widest px-2.5 py-0.5 rounded-full uppercase">
                인기 플랜
              </span>
              <div>
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Starter 플랜</h3>
                    <span className="text-[10px] text-slate-400">1인 기업 입문용</span>
                  </div>
                  {currentPlan === 'starter' && (
                    <span className="bg-indigo-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded uppercase">
                      구독 중
                    </span>
                  )}
                </div>
                <div className="text-2xl font-bold text-slate-900 mb-4 tabular-nums">
                  ₩49,000 <span className="text-xs font-normal text-slate-400">/ 월</span>
                </div>
                <ul className="space-y-2 text-[11px] text-slate-500 border-t border-slate-100 pt-3.5">
                  <li className="flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                    <span>월 30개 콘텐츠 세트 자동 생성 (하루 1회)</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                    <span>SEO 최적화 가이드 블로그 정식 노출</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                    <span>Threads 자동 발행 및 첫 댓글 링크</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                    <span>인스타그램 고해상도 카드뉴스 제작</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                    <span>네이버 원클릭 복사 기능 무제한</span>
                  </li>
                </ul>
              </div>

              <div className="pt-3">
                {currentPlan === 'starter' ? (
                  <button disabled className="w-full bg-slate-100 text-slate-400 text-xs font-bold py-2.5 rounded-xl cursor-not-allowed border border-slate-200/50">
                    현재 이용 중인 플랜
                  </button>
                ) : (
                  <button
                    onClick={() => handlePlanChange('starter')}
                    disabled={loading !== null}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold py-2.5 rounded-xl shadow-sm transition cursor-pointer"
                  >
                    {loading === 'starter' ? '처리 중...' : 'Starter 플랜으로 변경'}
                  </button>
                )}
              </div>
            </div>

            {/* Pro Plan Card */}
            <div className={`p-5 rounded-2xl border flex flex-col justify-between min-h-[340px] relative shadow-sm ${
              currentPlan === 'pro'
                ? 'bg-white border-2 border-indigo-600'
                : 'bg-white border-slate-200'
            }`}>
              <span className="absolute top-0 right-5 -translate-y-1/2 bg-violet-600 text-white text-[9px] font-bold tracking-widest px-2 py-0.5 rounded-full uppercase">
                숏폼 전용
              </span>
              <div>
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Pro 플랜</h3>
                    <span className="text-[10px] text-slate-400">숏폼 영상 자동화 & 멀티스케일</span>
                  </div>
                  {currentPlan === 'pro' && (
                    <span className="bg-indigo-600 text-white text-[9px] font-bold px-1.5 py-0.5 rounded uppercase">
                      구독 중
                    </span>
                  )}
                </div>
                <div className="text-2xl font-bold text-slate-900 mb-4 tabular-nums">
                  ₩79,900 <span className="text-xs font-normal text-slate-400">/ 월</span>
                </div>
                <ul className="space-y-2 text-[11px] text-slate-500 border-t border-slate-100 pt-3.5">
                  <li className="flex items-start gap-1.5 font-medium text-slate-900">
                    <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                    <span>월 90개 세트 생성 (하루 3회 자동 생성)</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                    <span>Starter 요금제의 전체 블로그/SNS 기능 지원</span>
                  </li>
                  <li className="flex items-start gap-1.5 font-medium text-indigo-700">
                    <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                    <span>고품질 AI 성우 음성 포함 숏폼 영상 원클릭 자동 제작</span>
                  </li>
                  <li className="flex items-start gap-1.5 font-medium text-indigo-700">
                    <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                    <span>YouTube Shorts & TikTok 자동 업로드</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0 mt-0.5" />
                    <span>경량 음성 TTS 오디오 합성 지원</span>
                  </li>
                </ul>
              </div>

              <div className="pt-3">
                {currentPlan === 'pro' ? (
                  <button disabled className="w-full bg-slate-100 text-slate-400 text-xs font-bold py-2.5 rounded-xl cursor-not-allowed border border-slate-200/50">
                    현재 이용 중인 플랜
                  </button>
                ) : (
                  <button
                    onClick={() => handlePlanChange('pro')}
                    disabled={loading !== null}
                    className="w-full bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold py-2.5 rounded-xl shadow-sm transition active:scale-95 cursor-pointer"
                  >
                    {loading === 'pro' ? '처리 중...' : 'Pro 플랜으로 업그레이드'}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* 청구 정보 및 인보이스 안내 */}
          <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm flex gap-2.5">
            <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-xs font-bold text-slate-900 mb-1">결제 주기 및 환불 안내</h4>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                정기결제 구독 수단이 설정된 경우, 매월 이용 시작 일자(최초 결제일)에 정기 청구가 이루어지며 해당 주기에 크레딧 한도가 자동으로 리셋됩니다.
                미사용한 크레딧은 이월되지 않습니다. 결제 대행 제휴 수수료로 토스페이먼츠 PG 정합성을 준수합니다.
              </p>
            </div>
          </div>
        </div>

        {/* 토스페이먼츠 빌링키 가상 등록 폼 카드 */}
        <div className="bg-white border border-slate-200 shadow-sm p-5 rounded-2xl flex flex-col justify-between">
          <form onSubmit={handleTossBillingSetup} className="space-y-4">
            <div className="border-b border-slate-100 pb-3 mb-2">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-slate-500" />
                정기결제 수단 설정
              </h3>
              <p className="text-[10px] text-slate-400 mt-0.5">토스페이먼츠 간편 정기 결제</p>
            </div>

            {/* 카드번호 */}
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                카드번호
              </label>
              <input
                type="text"
                required
                maxLength={19}
                placeholder="4514 - 1234 - 5678 - 9012"
                value={cardNumber}
                onChange={(e) => setCardNumber(e.target.value)}
                className="w-full bg-white border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none transition font-mono"
              />
            </div>

            {/* 유효기간 / CVC */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  만료일 (MM/YY)
                </label>
                <input
                  type="text"
                  required
                  maxLength={5}
                  placeholder="12/30"
                  value={cardExpiry}
                  onChange={(e) => setCardExpiry(e.target.value)}
                  className="w-full bg-white border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none transition font-mono text-center"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  CVC (CVC/CVV)
                </label>
                <input
                  type="password"
                  required
                  maxLength={3}
                  placeholder="***"
                  value={cardCvc}
                  onChange={(e) => setCardCvc(e.target.value)}
                  className="w-full bg-white border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none transition font-mono text-center"
                />
              </div>
            </div>

            {/* 카드 비번 앞 2자리 */}
            <div>
              <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                카드 비밀번호 앞 2자리
              </label>
              <input
                type="password"
                required
                maxLength={2}
                placeholder="**"
                value={cardPassword}
                onChange={(e) => setCardPassword(e.target.value)}
                className="w-full bg-white border border-slate-200 focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none transition font-mono text-center"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading === 'toss'}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 rounded-xl transition text-xs flex items-center justify-center gap-2 cursor-pointer shadow-sm"
              >
                {loading === 'toss' ? (
                  <span className="animate-spin inline-block h-3.5 w-3.5 border-2 border-white border-t-transparent rounded-full" />
                ) : <CreditCard className="w-3.5 h-3.5" />}
                {isCardConnected ? '정기결제 카드 변경하기' : '토스 빌링키 정기결제 수단 등록'}
              </button>
            </div>
          </form>

          {isCardConnected && (
            <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-3.5 mt-4 text-center text-xs text-indigo-800 flex flex-col items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-indigo-600" />
              <div>
                <span className="font-bold">정기 결제 수단 연동 완료</span>
                <p className="text-[10px] text-indigo-600 font-mono mt-0.5">
                  카드번호: **** - **** - **** - {cardNumber.slice(-4) || '9012'}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
      
      {/* 플로팅 AI 마케팅 상담창 연동 */}
      <AIChatWidget workspaceId={workspace.id} workspaceName={workspace.name} />
    </div>
  );
}
