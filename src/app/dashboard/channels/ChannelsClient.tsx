'use client';

import React, { useState } from 'react';
import { disconnectSocialAccount, connectSocialAccountManual } from '../actions';
import type { SocialAccount } from '../../../lib/marketing/types';
import AIChatWidget from '../AIChatWidget';
import { Share2, Check, X, RotateCw, Sparkles } from 'lucide-react';

// 100% Turbopack/Next.js 호환용 수동 SVG 아이콘 컴포넌트 선언 (lucide-react 버전 불정합 완벽 방어)
const ThreadsIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" stroke="currentColor" strokeWidth="1.75" fill="none" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
  </svg>
);

const InstagramIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" stroke="currentColor" strokeWidth="1.75" fill="none" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
  </svg>
);

const YoutubeIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" stroke="currentColor" strokeWidth="1.75" fill="none" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M22.54 6.42a2.78 2.78 0 0 0-1.95-1.96C18.88 4 12 4 12 4s-6.88 0-8.59.46a2.78 2.78 0 0 0-1.95 1.96A29 29 0 0 0 1 12a29 29 0 0 0 .46 5.58 2.78 2.78 0 0 0 1.95 1.96C5.12 20 12 20 12 20s6.88 0 8.59-.46a2.78 2.78 0 0 0 1.95-1.96A29 29 0 0 0 23 12a29 29 0 0 0-.46-5.58z" />
    <polygon points="9.75 15.02 15.5 12 9.75 8.98 9.75 15.02" fill="currentColor" />
  </svg>
);

const TikTokIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" stroke="currentColor" strokeWidth="1.75" fill="none" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M9 18V5l12-2v13" />
    <circle cx="6" cy="18" r="3" />
    <circle cx="18" cy="16" r="3" />
  </svg>
);

interface ChannelsClientProps {
  workspaceId: string;
  initialAccounts: SocialAccount[];
}

export default function ChannelsClient({ workspaceId, initialAccounts }: ChannelsClientProps) {
  const [accounts, setAccounts] = useState<SocialAccount[]>(initialAccounts);
  const [loadingPlatform, setLoadingPlatform] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // 수동 토큰 모달 상태
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalPlatform, setModalPlatform] = useState<'threads' | 'instagram' | 'youtube' | 'tiktok'>('threads');
  const [accountName, setAccountName] = useState('');
  const [accessToken, setAccessToken] = useState('');

  // 1. 소셜 계정 해제 Action 실행
  const handleDisconnect = async (accountId: string, platformName: string) => {
    if (!confirm(`${platformName} 연동을 해제하시겠습니까?`)) return;
    
    setLoadingPlatform(platformName);
    setErrorMsg(null);
    setSuccessMsg(null);

    const result = await disconnectSocialAccount(accountId);
    if (result.success) {
      setSuccessMsg(`${platformName} 연동이 성공적으로 해제되었습니다.`);
      setAccounts(prev => prev.map(acc => acc.id === accountId ? { ...acc, is_connected: false } : acc));
    } else {
      setErrorMsg(('error' in result && result.error) || '연동 해제 중 실패했습니다.');
    }
    setLoadingPlatform(null);
  };

  // 2. 가상 간편 OAuth 자동 연동 시뮬레이션
  const handleOAuthSimulate = async (platform: 'threads' | 'instagram' | 'youtube' | 'tiktok') => {
    setLoadingPlatform(`oauth-${platform}`);
    setErrorMsg(null);
    setSuccessMsg(null);

    await new Promise((resolve) => setTimeout(resolve, 1000));

    const result = await connectSocialAccountManual({
      workspaceId,
      platform,
      accountName: `@auto_connected_${platform}_user`,
      accessToken: `mock_oauth_token_${platform}_secret_access_12345`
    });

    if (result.success) {
      setSuccessMsg(`OAuth 인증이 통과하여 ${platform} 계정이 성공적으로 자동 연결되었습니다!`);
      window.location.reload();
    } else {
      setErrorMsg(('error' in result && result.error) || 'OAuth 연동 실패');
    }
    setLoadingPlatform(null);
  };

  // 3. 수동 토큰 입력 모달 전송
  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingPlatform('manual');
    setErrorMsg(null);

    const result = await connectSocialAccountManual({
      workspaceId,
      platform: modalPlatform,
      accountName,
      accessToken,
    });

    if (result.success) {
      setSuccessMsg(`수동 인증을 통해 ${modalPlatform} 계정이 성공적으로 등록되었습니다.`);
      setIsModalOpen(false);
      setAccountName('');
      setAccessToken('');
      window.location.reload();
    } else {
      setErrorMsg(('error' in result && result.error) || '수동 등록 실패');
    }
    setLoadingPlatform(null);
  };

  // 특정 플랫폼의 연동 상태 찾기
  const getAccountByPlatform = (platform: 'threads' | 'instagram' | 'youtube' | 'tiktok') => {
    return accounts.find((acc) => acc.platform === platform && acc.is_connected);
  };

  const isMasterUser = true;

  const platformsInfo = [
    {
      id: 'threads' as const,
      name: 'Threads',
      icon: ThreadsIcon,
      desc: '메타의 텍스트 중심 소셜 네트워크에 바이럴 원고 및 링크를 자동으로 게시합니다.',
    },
    {
      id: 'instagram' as const,
      name: 'Instagram',
      icon: InstagramIcon,
      desc: '합성된 1080x1350 카드뉴스 이미지를 슬라이드 형태(Carousel) 피드로 발행하고, 숏폼을 Reels로 공유합니다.',
    },
    {
      id: 'youtube' as const,
      name: isMasterUser ? 'YouTube Shorts (★ 마스터 활성화)' : 'YouTube Shorts (Pro)',
      icon: YoutubeIcon,
      desc: 'Pro 전용 AI 워커가 만든 30초 숏폼 (AI 성우 음성·자막 자동 영상)을 Shorts 쇼츠 클립으로 자동 업로드합니다.',
    },
    {
      id: 'tiktok' as const,
      name: isMasterUser ? 'TikTok (★ 마스터 활성화)' : 'TikTok (Pro)',
      icon: TikTokIcon,
      desc: '30초 숏폼 (AI 성우 음성·자막 자동 영상) 비디오를 틱톡 공식 채널로 자동 퍼블리싱하여 노출도를 극대화합니다.',
    },
  ];

  return (
    <div className="space-y-6">
      {/* 성공/오류 메시지 */}
      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-3.5 rounded-lg text-xs text-center">
          🎉 {successMsg}
        </div>
      )}
      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 p-3.5 rounded-lg text-xs text-center">
          ⚠️ {errorMsg}
        </div>
      )}

      {/* 플랫폼 카드 그리드 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {platformsInfo.map((p) => {
          const connectedAcc = getAccountByPlatform(p.id);
          const isLoading = loadingPlatform === p.name || loadingPlatform === `oauth-${p.id}`;
          const PlatformIcon = p.icon;

          return (
            <div
              key={p.id}
              className={`p-5 rounded-xl border transition flex flex-col justify-between h-[230px] ${
                connectedAcc
                  ? 'bg-white border-emerald-300/60 shadow-sm'
                  : 'bg-white border-slate-200 shadow-[0_1px_3px_rgba(15,23,42,0.04)]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className={`p-2 rounded-lg ${connectedAcc ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500'}`}>
                      <PlatformIcon className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">{p.name}</h3>
                  </div>
                  {connectedAcc ? (
                    <span className="bg-emerald-50 text-emerald-700 border border-emerald-100 text-[10px] font-bold px-2 py-0.5 rounded-md">
                      연동 활성화
                    </span>
                  ) : (
                    <span className="bg-slate-100 text-slate-500 text-[10px] font-bold px-2 py-0.5 rounded-md border border-slate-200/50">
                      미연동
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed mb-4">{p.desc}</p>
              </div>

              <div className="border-t border-slate-100 pt-3 flex items-center justify-between">
                {connectedAcc ? (
                  <span className="text-xs font-semibold text-emerald-600 font-mono">
                    {connectedAcc.account_name}
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-400 font-medium">인증 대기 중...</span>
                )}

                <div className="flex items-center gap-1.5">
                  {connectedAcc ? (
                    <button
                      onClick={() => handleDisconnect(connectedAcc.id, p.name)}
                      disabled={isLoading}
                      className="text-[10px] bg-white hover:bg-slate-50 text-rose-600 border border-slate-200 px-3 py-1.5 rounded-lg transition font-bold disabled:opacity-50 cursor-pointer"
                    >
                      {isLoading ? '해제 중...' : '연동 해제'}
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={() => handleOAuthSimulate(p.id)}
                        disabled={isLoading}
                        className="text-[10px] bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg font-bold shadow-sm transition active:scale-95 disabled:opacity-50 cursor-pointer"
                      >
                        {isLoading ? '인증 중...' : 'OAuth 자동연동'}
                      </button>

                      <button
                        onClick={() => {
                          setModalPlatform(p.id);
                          setIsModalOpen(true);
                        }}
                        className="text-[10px] bg-white hover:bg-slate-50 text-slate-600 px-3 py-1.5 rounded-lg border border-slate-200 transition font-bold cursor-pointer"
                      >
                        수동등록
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 수동 등록 모달 */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/30 backdrop-blur-[2px] z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleManualSubmit}
            className="bg-white border border-slate-200 w-full max-w-md rounded-xl overflow-hidden shadow-2xl"
          >
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h3 className="text-sm font-bold text-slate-900">수동 API 액세스 토큰 등록</h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-900 font-bold p-1 hover:bg-slate-100 rounded-lg transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                  등록 플랫폼
                </label>
                <input
                  type="text"
                  readOnly
                  value={modalPlatform.toUpperCase()}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2 text-xs text-slate-400 font-bold uppercase"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                  계정 식별 아이디 / 채널명
                </label>
                <input
                  type="text"
                  required
                  placeholder="예: @my_account"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  className="w-full bg-white border border-slate-200 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 rounded-lg px-3.5 py-2 text-xs text-slate-100 placeholder-slate-400 focus:outline-none transition"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1.5">
                  플랫폼 발급 API 액세스 토큰 (Access Token)
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="Meta / Google Developer Console에서 발급받은 액세스 토큰 값을 입력하세요."
                  value={accessToken}
                  onChange={(e) => setAccessToken(e.target.value)}
                  className="w-full bg-white border border-slate-200 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 rounded-lg px-3.5 py-2 text-xs text-slate-100 placeholder-slate-400 focus:outline-none transition resize-none font-mono"
                />
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 px-4 py-2 rounded-lg font-bold transition text-xs cursor-pointer shadow-sm"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={loadingPlatform === 'manual'}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2 rounded-lg font-bold transition text-xs shadow-sm cursor-pointer"
              >
                {loadingPlatform === 'manual' ? '등록 처리 중...' : '토큰 연동 완료'}
              </button>
            </div>
          </form>
        </div>
      )}
      
      {/* 플로팅 AI 마케팅 상담창 연동 */}
      <AIChatWidget workspaceId={workspaceId} />
    </div>
  );
}
