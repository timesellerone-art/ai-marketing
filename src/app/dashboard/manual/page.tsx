'use client';

import React, { useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import AIChatWidget from '../AIChatWidget';
import { Sparkles, User, Share2, LayoutDashboard, CreditCard, HelpCircle, Check, Copy } from 'lucide-react';

/**
 * 📖 AI 마케팅 SaaS 대시보드 내장 고객용 사용 설명서 (Client Component)
 * - 미려한 화이트 & 에메랄드 테마 UI, 목차 사이드바, 복사 가능한 꿀팁 박스, FAQ 아코디언 컴포넌트 탑재
 */
function ManualPageContent() {
  const searchParams = useSearchParams();
  const workspaceId = searchParams.get('workspace_id') || '00000000-0000-0000-0000-000000000001';
  const [activeTab, setActiveTab] = useState<'overview' | 'onboarding' | 'channels' | 'dashboard' | 'billing' | 'faq'>('overview');
  const [copiedText, setCopiedText] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const copyTipText = () => {
    const text = `매장 뒤뜰에서 직접 재배한 유기농 딸기와 밀가루를 쓰지 않고 100% 쌀가루만을 고집해 아토피 환아나 소화가 어려운 노인분들도 안심하고 드실 수 있는 무가당 딸기 쌀케이크 전문 베이커리 카페`;
    navigator.clipboard.writeText(text);
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
  };

  const toggleFaq = (index: number) => {
    setOpenFaq(openFaq === index ? null : index);
  };

  const menuItems = [
    { id: 'overview', label: '서비스 개요', icon: Sparkles },
    { id: 'onboarding', label: '1단계: 온보딩', icon: User },
    { id: 'channels', label: '2단계: 소셜 연동', icon: Share2 },
    { id: 'dashboard', label: '3단계: 대시보드', icon: LayoutDashboard },
    { id: 'billing', label: '4단계: 요금제', icon: CreditCard },
    { id: 'faq', label: 'FAQ & 문제해결', icon: HelpCircle },
  ] as const;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex text-slate-800 font-sans">
      {/* 1. 사용설명서 왼쪽 전용 목차 내비게이션 */}
      <aside className="w-64 border-r border-slate-200/80 bg-white flex flex-col justify-between p-6 shadow-[1px_0_3px_rgba(15,23,42,0.02)]">
        <div className="space-y-8">
          <div>
            <span className="text-[10px] font-extrabold text-indigo-600 uppercase tracking-widest block mb-1">USER GUIDE</span>
            <h2 className="text-lg font-bold text-slate-900 tracking-tight">
              시스템 사용설명서
            </h2>
          </div>

          <nav className="space-y-1">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2.5 transition cursor-pointer ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700 shadow-sm border border-indigo-100'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-indigo-600' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl text-center">
          <a
            href={`/dashboard?workspace_id=${workspaceId}`}
            className="block w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs transition"
          >
            대시보드 홈으로
          </a>
        </div>
      </aside>

      {/* 2. 메인 설명서 콘텐츠 영역 */}
      <main className="flex-1 overflow-y-auto p-6 lg:p-10 relative z-10">
        <div className="max-w-4xl mx-auto bg-white border border-slate-200 rounded-2xl p-8 space-y-8 shadow-sm">
        
        {/* 상단 공통 헤더 */}
        <div className="border-b border-slate-200 pb-5">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="px-2.5 py-0.5 bg-indigo-50 border border-indigo-200 rounded-full text-indigo-600 text-[10px] font-bold">
              가이드라인 5분 마스터
            </span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900">서비스 시작을 위한 올인원 사용 설명서</h1>
          <p className="text-xs text-slate-500 mt-1">
            구독 가입 후 자율 홍보 마케팅 팀을 100% 활용해 트래픽 매출 전환율을 극대화시키는 핵심 사용 공식입니다.
          </p>
        </div>

        {/* 탭 분기 렌더링 영역 */}

        {/* [탭 1] 서비스 개요 */}
        {activeTab === 'overview' && (
          <div className="space-y-6 animate-fade-in">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white border border-slate-200/80 p-5 rounded-xl shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                <h3 className="text-sm font-semibold text-slate-900 mb-3.5 flex items-center gap-2">
                  <span className="p-1 bg-indigo-50 text-indigo-600 rounded-md text-xs">
                    <Sparkles className="w-3.5 h-3.5" />
                  </span> 
                  자율 주행 AI 마케팅 에이전트
                </h3>
                <p className="text-slate-600 text-xs leading-relaxed">
                  본 서비스는 대표님이 마케팅 원고를 한 줄도 생각하지 않아도, 지정된 매일 정해진 시간마다 브랜드 프로필을 밀착 연계 학습하여 소셜 채널 기획, 감점 비평 검수 및 고화질 캐러셀 그래픽 PNG 합성까지 일괄 자동 실행하는 자율주행형 마케팅 오케스트레이션 솔루션입니다.
                </p>
              </div>
              <div className="bg-white border border-slate-200/80 p-5 rounded-xl shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                <h3 className="text-sm font-semibold text-slate-900 mb-3.5 flex items-center gap-2">
                  <span className="p-1 bg-indigo-50 text-indigo-600 rounded-md text-xs">
                    <CreditCard className="w-3.5 h-3.5" />
                  </span>
                  원가 방어 및 최적화 아키텍처
                </h3>
                <p className="text-slate-600 text-xs leading-relaxed">
                  유료 타사 비디오 렌더링 및 외부 이미지 소스를 일절 쓰지 않기 때문에 건당 카피 기획 요금을 절약하고, 고정 비용 없이 24시간 대표님만을 전담해 쉬지 않는 홍보 전문가 역할을 수행하도록 원가를 영리하게 설계했습니다.
                </p>
              </div>
            </div>

            {/* 4대 에이전트 타임라인 가이드 */}
            <div className="bg-white border border-slate-200/80 p-6 rounded-xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">4대 특화 AI 마케터 에이전트의 밀착 협업</h3>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-lg space-y-1.5 relative">
                  <span className="absolute top-2 right-2 text-slate-300 font-extrabold text-sm tabular-nums">01</span>
                  <h4 className="font-bold text-indigo-600 text-xs">트렌드 분석가</h4>
                  <p className="text-[11px] text-slate-500 leading-normal">브랜드 가치를 기준해 매번 겹치지 않는 가장 매혹적인 주제와 고유 영문 주소를 발굴합니다.</p>
                </div>
                <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-lg space-y-1.5 relative">
                  <span className="absolute top-2 right-2 text-slate-300 font-extrabold text-sm tabular-nums">02</span>
                  <h4 className="font-bold text-indigo-600 text-xs">멀티 채널 카피라이터</h4>
                  <p className="text-[11px] text-slate-500 leading-normal">SEO형 1500자 원고, SNS 본문, 카드뉴스 텍스트, 네이버 카페 원고를 4대 톤앤매너에 맞춰 자동 전이 집필합니다.</p>
                </div>
                <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-lg space-y-1.5 relative">
                  <span className="absolute top-2 right-2 text-slate-300 font-extrabold text-sm tabular-nums">03</span>
                  <h4 className="font-bold text-indigo-600 text-xs">환각 & 금칙 비평가</h4>
                  <p className="text-[11px] text-slate-500 leading-normal">금칙어나 가짜 할인율, 조작 후기 등의 환각(Hallucination) 현상을 정밀 실시간 채점하여 80점 도달 시까지 강제 자동 수정을 통제합니다.</p>
                </div>
                <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-lg space-y-1.5 relative">
                  <span className="absolute top-2 right-2 text-slate-300 font-extrabold text-sm tabular-nums">04</span>
                  <h4 className="font-bold text-indigo-600 text-xs">미디어 퍼블리셔</h4>
                  <p className="text-[11px] text-slate-500 leading-normal">Vercel OG 기반 고해상도 카드뉴스 캐러셀을 실시간 렌더링 드로잉한 뒤, 인스타그램/스레드 배포 및 예약을 집행합니다.</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* [탭 2] 온보딩 설정 요령 */}
        {activeTab === 'onboarding' && (
          <div className="space-y-6 animate-fade-in">
            <h3 className="text-base font-semibold text-slate-900">브랜드 프로필 온보딩 기입 필승 전략</h3>
            <p className="text-xs text-slate-500">
              AI는 입력된 정보가 명밀할수록 깊이 있고 전문적인 카피라이팅 결과물을 기획해 냅니다.
            </p>

            <div className="bg-white border border-slate-200/80 p-5 rounded-xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] space-y-3.5">
              <h4 className="font-bold text-slate-900 text-sm">핵심 기입 꿀팁: 가치 제안(Value Proposition) 극대화 방법</h4>
              <p className="text-slate-600 text-xs leading-relaxed">
                단순히 단어 형태의 정보(예: 저희는 케이크 전문 베이커리 카페입니다)를 주기보다, 어떤 특허, 타겟이 겪는 애로사항 해결, 핵심 부각점을 문장 형태로 가득 채울수록 AI는 극도의 고효율 세그멘테이션 마케터로 진화합니다.
              </p>

              {/* 카피 가능한 꿀팁 박스 */}
              <div className="bg-slate-50 border border-slate-200 p-4 rounded-lg flex items-center justify-between gap-4">
                <div className="text-xs text-slate-500 italic font-mono leading-relaxed">
                  &quot;매장 뒤뜰에서 직접 재배한 유기농 딸기와 밀가루를 쓰지 않고 100% 쌀가루만을 고집해 아토피 환아나 소화가 어려운 노인분들도 안심하고 드실 수 있는 무가당 딸기 쌀케이크 전문 베이커리 카페&quot;
                </div>
                <button
                  onClick={copyTipText}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap flex items-center gap-1 cursor-pointer ${
                    copiedText ? 'bg-indigo-600 text-white' : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200/50'
                  }`}
                >
                  {copiedText ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedText ? '복사완료!' : '예시 복사'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white border border-slate-200/80 p-4 rounded-xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] space-y-1">
                <span className="text-[10px] font-extrabold text-indigo-600 tracking-wider">추천 가이드라인</span>
                <h4 className="font-bold text-slate-900 text-xs">안전 필터 금칙어 설정 권장</h4>
                <p className="text-[11px] text-slate-500 leading-normal">
                  무조건, 100% 장담, 최고, 최고의 혁신 등 소셜 플랫폼이나 과대광고 심의에 위반되기 쉬운 단어들을 배제 금칙어 란에 쉼표로 구별해 등록하세요.
                </p>
              </div>
              <div className="bg-white border border-slate-200/80 p-4 rounded-xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] space-y-1">
                <span className="text-[10px] font-extrabold text-indigo-600 tracking-wider">테마 가이드</span>
                <h4 className="font-bold text-slate-900 text-xs">브랜드 고유 디자인 테마 지정</h4>
                <p className="text-[11px] text-slate-500 leading-normal">
                  모던 다크(테크/SaaS), 클린 라이트(뷰티/라이프), 에메랄드 프로(전문직/금융), 웜 에디토리얼(아날로그/인문) 중 자사 브랜드에 부합하는 그래픽 테마를 직접 선택하실 수 있습니다.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* [탭 3] 채널 연동 가이드 */}
        {activeTab === 'channels' && (
          <div className="space-y-6 animate-fade-in">
            <h3 className="text-base font-semibold text-slate-900">소셜 미디어 플랫폼 채널 연동 안내</h3>
            
            <div className="bg-white border border-slate-200/80 p-5 rounded-xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] space-y-3">
              <h4 className="font-bold text-indigo-600 text-sm">Threads & Instagram Business 비즈니스 계정 자동 연동</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                대시보드의 [소셜 채널 연동] 메뉴에서 플랫폼 옆에 있는 연동 버튼을 터치하십시오. 페이스북/인스타 공식 OAuth 페이지로 이동하여 안전하게 권한을 수락하면 토큰이 자동 갱신 및 연동 보정됩니다.
              </p>
              <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 text-[11px] rounded-lg leading-relaxed">
                <strong>액세스 토큰 60일 주기 갱신 법칙:</strong> 해외 공식 메타 정책으로 계정 보호 토큰은 최대 60일 주기로 만료됩니다. 발행 실패 알림 발생 시 해당 페이지에서 가볍게 <strong>[재연동]</strong> 한 번만 다시 실행해 주시면 해결됩니다.
              </div>
            </div>

            <div className="bg-white border border-slate-200/80 p-5 rounded-xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] space-y-3">
              <h4 className="font-bold text-indigo-600 text-sm">네이버 블로그 및 카페를 위한 안심 발행 구조 (원클릭 복사함)</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                네이버는 어뷰징 및 서드파티 발행 프로그램의 글을 인공지능이 즉각 저품질 필터링으로 차단합니다. 당사는 <strong>네이버 공식 SEO 랭킹(C-Rank 고득점)에서 고객님의 자사 블로그 상위 노출을 철저히 보호</strong>하기 위해 원클릭 복사대기함 방식을 제공합니다.
              </p>
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5">
                <h5 className="font-bold text-xs text-slate-800">복사함 사용 순서</h5>
                <ol className="text-[11px] text-slate-500 space-y-1 list-decimal pl-4 leading-normal">
                  <li>대시보드의 타임라인 리스트 우측에서 <strong>[원클릭 복사 & 뷰어]</strong> 버튼 클릭</li>
                  <li>팝업 모달 하단에서 <strong>[블로그 본문 전체 복사]</strong> 버튼 클릭 ➡️ 줄바꿈 레이아웃을 보존한 완벽 복사 완료</li>
                  <li>자신의 네이버 블로그 에디터에 붙여넣기(Ctrl+V) 한 뒤, 해당 포스트의 카드뉴스 이미지를 드래그 삽입하여 즉시 안전 발행!</li>
                </ol>
              </div>
            </div>
          </div>
        )}

        {/* [탭 4] 대시보드 활용법 */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6 animate-fade-in">
            <h3 className="text-base font-semibold text-slate-900">대시보드 관제탑 스마트 활용 가이드</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white border border-slate-200/80 p-4 rounded-xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] space-y-2">
                <div className="w-8 h-8 bg-indigo-50 text-indigo-600 flex items-center justify-center rounded-lg text-xs font-bold">⚡</div>
                <h4 className="font-bold text-slate-900 text-xs">지금 수동 1건 생성</h4>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  자동 스케줄링 발행 시점을 기다릴 필요 없이 즉시 AI 마케터 팀에 새로운 원고 작성을 긴급 명령하여 바로 생성 테스트를 해보실 수 있습니다.
                </p>
              </div>

              <div className="bg-white border border-slate-200/80 p-4 rounded-xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] space-y-2">
                <div className="w-8 h-8 bg-indigo-50 text-indigo-600 flex items-center justify-center rounded-lg text-xs font-bold">🔘</div>
                <h4 className="font-bold text-slate-900 text-xs">자율 발행 ON/OFF 스위치</h4>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  매일 백그라운드 크론이 정해진 간격으로 글을 자율 기획하고 배포하는 프로세스를 통제합니다. 임시 일시 중단이 필요할 때 비상 브레이크로 유용합니다.
                </p>
              </div>

              <div className="bg-white border border-slate-200/80 p-4 rounded-xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] space-y-2">
                <div className="w-8 h-8 bg-indigo-50 text-indigo-600 flex items-center justify-center rounded-lg text-xs font-bold">🔍</div>
                <h4 className="font-bold text-slate-900 text-xs">비평가 채점 피드백</h4>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  금칙어 발견 등으로 점수가 80점 미만으로 낮게 채점되어 감점 사유가 남겨진 재작성 이력과, AI의 비평가 피드백 소구를 세밀하게 실시간 모니터할 수 있습니다.
                </p>
              </div>
            </div>

            <div className="bg-white border border-slate-200/80 p-5 rounded-xl shadow-[0_1px_3px_rgba(15,23,42,0.04)] space-y-2">
              <h4 className="font-bold text-slate-900 text-sm">핵심 마케팅 성과분석 지표(CVR) 파악법</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                상세 SEO 블로그 가이드라인 페이지에 자동 탑재되는 클릭 중계기 트래커 시스템을 이용해, 유저들의 단순 유입조회와 이에 동참한 랜딩페이지 최종 전환수(CVR)를 백분율 차트로 명확히 팩트 연동해 보여줍니다.
              </p>
            </div>
          </div>
        )}

        {/* [탭 5] 요금제 가이드 */}
        {activeTab === 'billing' && (
          <div className="space-y-6 animate-fade-in">
            <h3 className="text-base font-semibold text-slate-900">요금제 및 예산 보호 정책</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white border border-slate-200/80 p-5 rounded-xl relative overflow-hidden shadow-[0_1px_3px_rgba(15,23,42,0.04)] h-[170px] flex flex-col justify-between">
                <div>
                  <div className="absolute top-0 right-0 px-2.5 py-0.5 bg-slate-100 text-slate-600 text-[10px] font-bold rounded-bl-lg">기본형</div>
                  <h4 className="font-bold text-slate-900 text-sm">Starter 플랜 <span className="text-xs font-normal text-slate-400">/ 월 49,000원</span></h4>
                  <ul className="text-[11px] text-slate-500 space-y-1 pt-2 list-disc pl-4 leading-normal">
                    <li>월간 기본 30 Credits 기획 충전제공</li>
                    <li>스레드 (Threads), 인스타그램 (Instagram) 배포 및 네이버 연동</li>
                  </ul>
                </div>
              </div>

              <div className="bg-indigo-50/15 border border-indigo-200/60 p-5 rounded-xl relative overflow-hidden shadow-[0_1px_3px_rgba(15,23,42,0.04)] h-[170px] flex flex-col justify-between">
                <div>
                  <div className="absolute top-0 right-0 px-2.5 py-0.5 bg-indigo-600 text-white text-[10px] font-bold rounded-bl-lg">인기 플랜</div>
                  <h4 className="font-bold text-slate-900 text-sm">Pro 플랜 <span className="text-xs font-semibold text-indigo-600">/ 월 79,900원</span></h4>
                  <ul className="text-[11px] text-slate-600 space-y-1 pt-2 list-disc pl-4 leading-normal">
                    <li>월간 기본 90 Credits 고속 충전제공</li>
                    <li>카드뉴스 PNG 합성 및 <strong>고품질 AI 성우 음성 포함 숏폼 영상 원클릭 자동 제작</strong></li>
                  </ul>
                </div>
              </div>
            </div>

            <div className="p-4 bg-indigo-50 border border-indigo-100 text-indigo-800 text-xs rounded-xl font-medium leading-relaxed">
              <strong>당사만의 유일한 크레딧 안심 차감 실드:</strong><br />
              자동 기획 중 어떠한 에러가 나거나 토큰 만료 등의 사유로 발행 실패(&quot;failed&quot;) 상태가 된 포스트는 <strong>크레딧 정산을 일절 집행하지 않고 차감 수치에서 자동 제외</strong>시킵니다. 오직 완벽하게 drafted/published 완료된 보석 같은 결과물만 안전 정산합니다!
            </div>
          </div>
        )}

        {/* [탭 6] FAQ & 자가 진단 */}
        {activeTab === 'faq' && (
          <div className="space-y-4 animate-fade-in">
            <h3 className="text-base font-semibold text-slate-900">자주 묻는 질문 (FAQ) & 긴급 자가 해결</h3>

            <div className="space-y-3">
              {[
                {
                  q: '발행 상태가 실패(failed)라고 적혀있는데, 어떻게 치료하나요?',
                  a: '대시보드 하단 리스트의 우측 끝에 위치한 [재시도(Retry)] 버튼을 1회 누르십시오. AI 복구 워커가 즉각 깨어나 실패한 위치(예: 소셜 배포 API 규정 만료 등)를 정밀 진단한 뒤 해당 파트만 안전하게 이어서 즉시 완료합니다. 추가 크레딧 소모는 없습니다.'
                },
                {
                  q: '소셜 계정의 연동 상태는 60일 뒤에 왜 만료되며 해결법은 무엇인가요?',
                  a: 'Meta와 Google의 대고객 개인정보 보호 정책 상 외부 API 호출을 허용하는 권한 토큰은 60일의 유효 주기를 강제합니다. 토큰 유효기간이 끝나 자동 발행이 대기될 때는 [소셜 채널 연동] 페이지에 가볍게 재방문하셔서 [재연동] 버튼을 한 번만 클릭해 인가해 주시면 됩니다.'
                },
                {
                  q: 'AI가 작성하는 카피 문맥의 전문성과 후킹 성과를 최고로 끌어올리는 극약처방은?',
                  a: 'AI 에이전트 카피라이터의 문구 수준은 브랜드 온보딩 란의 [가치 제안 및 핵심 소구점 (Value Proposition)]의 정교함에 99% 의존합니다. 단순히 업종명만 적는 것을 지양하고, 해당 타겟 고객 페르소나의 직접적인 고통(Pain Point)과 제품의 정량적 이득(Benefit), 제조 과정의 특이점과 철학을 2~3줄의 완성된 세부 문장으로 기재해주시는 것이 마법 같은 고효율 성과를 만드는 팁입니다.'
                }
              ].map((faq, idx) => (
                <div key={idx} className="bg-white border border-slate-200/80 rounded-xl overflow-hidden shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
                  <button
                    onClick={() => toggleFaq(idx)}
                    className="w-full text-left p-4 font-bold text-slate-800 flex items-center justify-between gap-4 hover:bg-slate-50 transition cursor-pointer text-xs"
                  >
                    <span>Q. {faq.q}</span>
                    <span className="text-slate-400 text-sm font-semibold">{openFaq === idx ? '−' : '+'}</span>
                  </button>
                  {openFaq === idx && (
                    <div className="p-4 bg-slate-50/50 text-[11px] text-slate-600 leading-relaxed border-t border-slate-100">
                      {faq.a}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        </div>
      </main>
      
      {/* 플로팅 AI 마케팅 상담창 연동 */}
      <AIChatWidget workspaceId={workspaceId} />
    </div>
  );
}

export default function ManualPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center text-slate-500 font-sans gap-4">
        <span className="animate-spin h-10 w-10 border-4 border-indigo-600 border-t-transparent rounded-full" />
        <span className="text-sm font-semibold text-slate-600">설명서 데이터를 수집하는 중입니다...</span>
      </div>
    }>
      <ManualPageContent />
    </Suspense>
  );
}
