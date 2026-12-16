import React from 'react';
import { supabaseAdmin } from '../../../lib/supabase/admin';
import type { Workspace } from '../../../lib/marketing/types';
import BillingClient from './BillingClient';
import { LayoutDashboard, Share2, CreditCard, Settings, BookOpen, Building2 } from 'lucide-react';

interface PageProps {
  searchParams: Promise<{
    workspace_id?: string;
  }>;
}

// 데모 전용 표준 UUID 고정
const DEMO_WORKSPACE_ID = '00000000-0000-0000-0000-000000000001';

const isUuid = (val: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);

// 0단계: 백엔드 오류 혹은 RLS 권한 거부 상황 대비 데모용 최고품질 폴백 데이터 정의
const MOCK_DEMO_WORKSPACE: Workspace = {
  id: DEMO_WORKSPACE_ID,
  owner_id: '00000000-0000-0000-0000-000000000003',
  name: '코드크래프트 (Demo Mode)',
  slug: 'code-craft',
  industry: '무설치 노코드 웹사이트 빌더',
  target_audience: '1인 창업가 및 스타트업 대표',
  target_url: 'https://code-craft.vercel.app',
  value_proposition: '코딩과 디자인 설계 지식 없이도 10분 만에 완벽한 반응형 옴니 모바일 랜딩 페이지와 상세페이지를 자동 빌드해 주는 클라우드 기반 1인 기업 전문 노코드 빌더 SaaS입니다.',
  forbidden_words: ['무조건', '100% 보장', '가장 혁신적인', '클릭하세요'],
  tone_rotation_index: 0,
  plan_tier: 'starter',
  monthly_credits: 30,
  used_credits: 3,
  is_active: true,
  created_at: new Date().toISOString()
};

/**
 * 플랜 관리 및 토스페이먼츠 정기 결제 빌링키 연동 페이지 (Server Component)
 * - DB 조회 장애 혹은 RLS 권한 거부 시, 중단 없는 고품질 모의 환경(Fallback Mode)으로 자동 우회 처리합니다.
 */
export default async function BillingPage({ searchParams }: PageProps) {
  const { workspace_id } = await searchParams;

  let activeWorkspaceId = workspace_id;
  if (!activeWorkspaceId || !isUuid(activeWorkspaceId)) {
    activeWorkspaceId = DEMO_WORKSPACE_ID;
  }

  let workspace: Workspace | null = null;
  let allWorkspaces: { id: string; name: string; slug: string }[] = [];

  try {
    // 1. 워크스페이스 조회
    const { data: fetchedWorkspace, error: wError } = await supabaseAdmin
      .from('workspaces')
      .select('*')
      .eq('id', activeWorkspaceId)
      .single();

    if (wError || !fetchedWorkspace) {
      throw wError || new Error('Workspace not found');
    }

    workspace = fetchedWorkspace as Workspace;

    // 2. 사이드바용 전체 워크스페이스 목록 조회
    const { data: fetchedWorkspaces, error: allWError } = await supabaseAdmin
      .from('workspaces')
      .select('id, name, slug');

    if (allWError) {
      throw allWError;
    }

    allWorkspaces = fetchedWorkspaces || [];

  } catch (error: any) {
    console.warn('[BILLING EXCEPTION] Database connection failed or RLS denied access. Falling back to mock data:', error?.message || error);
    
    const fs = require('fs');
    const path = require('path');
    const workspaceFile = path.join(process.cwd(), 'src/app/dashboard/demo_workspace_fallback.json');
    
    let localWorkspace: Workspace | null = null;
    if (fs.existsSync(workspaceFile)) {
      try {
        localWorkspace = JSON.parse(fs.readFileSync(workspaceFile, 'utf8')) as Workspace;
      } catch (e) {
        console.error('Failed to parse local fallback workspace:', e);
      }
    }

    const fallbackWorkspace = localWorkspace || MOCK_DEMO_WORKSPACE;
    workspace = fallbackWorkspace;
    activeWorkspaceId = DEMO_WORKSPACE_ID;
    allWorkspaces = [
      { id: DEMO_WORKSPACE_ID, name: fallbackWorkspace.name, slug: fallbackWorkspace.slug }
    ];
  }

  if (!workspace) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center text-slate-600 text-sm">
        워크스페이스를 불러올 수 없습니다. <a href="/login" className="text-emerald-600 font-bold ml-1 underline">로그인</a> 후 다시 시도해 주세요.
      </div>
    );
  }

  const castWorkspace = workspace;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex text-slate-800 font-sans">
      {/* 왼쪽 미니 사이드바 */}
      <aside className="w-64 border-r border-slate-200/80 bg-white flex flex-col justify-between p-6 shadow-[1px_0_3px_rgba(15,23,42,0.02)]">
        <div className="space-y-8">
          <div className="flex items-center gap-2">
            <span className="text-lg font-extrabold text-emerald-600 tracking-tight">
              AI Marketing Team
            </span>
          </div>

          {/* 워크스페이스 셀렉터 */}
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
              워크스페이스 목록
            </label>
            <div className="space-y-1">
              {(allWorkspaces || []).map((w) => {
                const isSelected = w.id === activeWorkspaceId;
                return (
                  <a
                    key={w.id}
                    href={`/dashboard?workspace_id=${w.id}`}
                    className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 transition ${
                      isSelected
                        ? 'bg-emerald-50 text-emerald-700 shadow-sm border border-emerald-100'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    <Building2 className={`w-3.5 h-3.5 ${isSelected ? 'text-emerald-600' : 'text-slate-400'}`} />
                    <span className="truncate">{w.name}</span>
                  </a>
                );
              })}
            </div>
          </div>

          {/* 공통 네비게이션 */}
          <nav className="space-y-2">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
              메뉴 관리
            </label>
            <div className="space-y-1">
              <a
                href={`/dashboard?workspace_id=${activeWorkspaceId}`}
                className="px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition"
              >
                <LayoutDashboard className="w-3.5 h-3.5 text-slate-400" />
                <span>대시보드 홈</span>
              </a>
              <a
                href={`/dashboard/channels?workspace_id=${activeWorkspaceId}`}
                className="px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition"
              >
                <Share2 className="w-3.5 h-3.5 text-slate-400" />
                <span>소셜 채널 연동</span>
              </a>
              <a
                href={`/dashboard/billing?workspace_id=${activeWorkspaceId}`}
                className="px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 bg-emerald-600 text-white shadow-sm transition"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>결제 및 플랜 관리</span>
              </a>
              <a
                href={`/dashboard?workspace_id=${activeWorkspaceId}&edit_profile=true`}
                className="px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition"
              >
                <Settings className="w-3.5 h-3.5 text-slate-400" />
                <span>내 서비스 정보 설정</span>
              </a>
              <a
                href={`/dashboard/manual?workspace_id=${activeWorkspaceId}`}
                className="px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition"
              >
                <BookOpen className="w-3.5 h-3.5 text-slate-400" />
                <span>사용 설명서</span>
              </a>
            </div>
          </nav>
        </div>

        {/* 사이드바 푸터 */}
        <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl text-center text-[10px] text-slate-400 leading-normal">
          Logged in as<br />
          <span className="font-semibold text-slate-600">demo@brand.com</span>
        </div>
      </aside>

      {/* 메인 콘텐츠 영역 */}
      <main className="flex-1 overflow-y-auto p-4 lg:p-5 relative z-10">
        <div className="max-w-5xl mx-auto space-y-6">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">플랜 확인 및 정기결제 빌링 관리</h1>
            <p className="text-xs text-slate-500 mt-1">
              현재 가동 중인 플랜 상세 스펙 및 토스페이먼츠 정기결제 수단을 관리하고 업그레이드를 결정합니다.
            </p>
          </div>

          {/* 클라이언트 사이드 빌링 카드 컴포넌트 호출 */}
          <BillingClient workspace={castWorkspace} />
        </div>
      </main>
    </div>
  );
}
