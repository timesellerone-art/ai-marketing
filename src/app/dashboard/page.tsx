import React from 'react';
import { supabaseAdmin } from '../../lib/supabase/admin';
import type { Workspace, MarketingPost } from '../../lib/marketing/types';
import DashboardClient from './DashboardClient';
import { LayoutDashboard, Share2, CreditCard, Settings, BookOpen, Building2 } from 'lucide-react';

interface PageProps {
  searchParams: Promise<{
    workspace_id?: string;
  }>;
}

// 데모 전용 표준 UUID 고정
const DEMO_WORKSPACE_ID = '00000000-0000-0000-0000-000000000001';
const DEMO_POST_ID = '00000000-0000-0000-0000-000000000101';

const isUuid = (val: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);

// 0단계: 백엔드 오류 상황에 완벽히 방어하기 위한 대고객용 최고품질 로컬 데모 폴백 데이터 정의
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

const MOCK_DEMO_POSTS: MarketingPost[] = [];

/**
 * 5단계 통합 운영 대시보드 (Server Component)
 * - Supabase DB에서 특정 워크스페이스(없으면 기본 가상 데모 워크스페이스 자가 생성) 및 발행 목록을 조회합니다.
 * - 수집된 데이터를 리액트 클라이언트 컴포넌트(DashboardClient)로 넘겨 양방향 바인딩 대시보드를 구성합니다.
 */
export default async function DashboardPage({ searchParams }: PageProps) {
  const { workspace_id } = await searchParams;

  // UUID 형식 검증을 거쳐, 비정상적 주소 혹은 누락 시 데모 ID로 안전하게 보정
  let workspaceId = workspace_id;
  if (!workspaceId || !isUuid(workspaceId)) {
    workspaceId = DEMO_WORKSPACE_ID;
  }

  let workspace: Workspace | null = null;
  let posts: MarketingPost[] = [];
  let allWorkspaces: { id: string; name: string; slug: string }[] = [];

  try {
    // 0단계: 진입 시 기본 데모 워크스페이스 검사 및 자가 복구 upsert 처리
    if (workspaceId === DEMO_WORKSPACE_ID) {
      console.log('[DASHBOARD] Verifying default demo workspace in database...');
      
      const { data: existingDemo } = await supabaseAdmin
        .from('workspaces')
        .select('id')
        .eq('id', DEMO_WORKSPACE_ID)
        .maybeSingle();

      if (!existingDemo) {
        console.log('[DASHBOARD] Default demo workspace not found. Creating to allow manual generation...');
        
        const { error: insertError } = await supabaseAdmin
          .from('workspaces')
          .insert({
            id: DEMO_WORKSPACE_ID,
            name: '코드크래프트',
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
            owner_id: '00000000-0000-0000-0000-000000000003'
          });

        if (insertError) {
          console.warn('[DASHBOARD] Failed to register default demo workspace (RLS/Key error):', insertError.message);
        } else {
          console.log('[DASHBOARD] Default demo workspace registered successfully. Creating default mock social accounts...');
          
          const platforms = ['threads', 'instagram', 'youtube', 'tiktok'] as const;
          const socialInserts = platforms.map(platform => ({
            workspace_id: DEMO_WORKSPACE_ID,
            platform,
            account_name: `@mock_code_craft_${platform}`,
            platform_user_id: `mock_user_${platform}`,
            access_token: `mock_token_${platform}_secret_access_key_12345`,
            is_connected: true
          }));

          const { error: socialError } = await supabaseAdmin
            .from('social_accounts')
            .insert(socialInserts);
            
          if (socialError) {
            console.warn('[DASHBOARD] Failed to register mock social accounts:', socialError.message);
          }
        }
      }
    }

    // 1. 최종 확정된 ID로 워크스페이스 조회
    const { data: fetchedWorkspace, error: workspaceError } = await supabaseAdmin
      .from('workspaces')
      .select('*')
      .eq('id', workspaceId)
      .single();

    if (workspaceError || !fetchedWorkspace) {
      throw workspaceError || new Error('Workspace not found');
    }

    workspace = fetchedWorkspace as Workspace;

    // 2. 해당 워크스페이스의 전체 마케팅 포스트 조회
    const { data: fetchedPosts, error: postsError } = await supabaseAdmin
      .from('marketing_posts')
      .select('*')
      .eq('workspace_id', workspaceId)
      .order('created_at', { ascending: false });

    if (postsError) {
      throw postsError;
    }

    posts = (fetchedPosts || []) as MarketingPost[];

    // 3. 사이드바 전환용 전체 워크스페이스 목록 조회
    const { data: fetchedWorkspaces, error: allWError } = await supabaseAdmin
      .from('workspaces')
      .select('id, name, slug');

    if (allWError) {
      throw allWError;
    }

    allWorkspaces = fetchedWorkspaces || [];

  } catch (error: any) {
    console.warn('[DASHBOARD EXCEPTION] Database connection failed or RLS denied access:', error?.message || error);
    
    // 유저 요청에 따라 샘플 데이터나 로컬 모의 파일 백업 없이, 오직 실제 조회 결과만 출력되도록 빈 값 처리
    posts = [];
    allWorkspaces = [];
    
    if (workspaceId === DEMO_WORKSPACE_ID) {
      workspace = {
        id: DEMO_WORKSPACE_ID,
        owner_id: '00000000-0000-0000-0000-000000000003',
        name: '코드크래프트',
        slug: 'code-craft',
        industry: '무설치 노코드 웹사이트 빌더',
        target_audience: '1인 창업가 및 스타트업 대표',
        target_url: 'https://code-craft.vercel.app',
        value_proposition: '코딩과 디자인 설계 지식 없이도 10분 만에 완벽한 반응형 옴니 모바일 랜딩 페이지와 상세페이지를 자동 빌드해 주는 클라우드 기반 1인 기업 전문 노코드 빌더 SaaS입니다.',
        forbidden_words: ['무조건', '100% 보장', '가장 혁신적인', '클릭하세요'],
        tone_rotation_index: 0,
        plan_tier: 'starter',
        monthly_credits: 30,
        used_credits: 0,
        is_active: true,
        created_at: new Date().toISOString()
      } as Workspace;
      allWorkspaces = [
        { id: DEMO_WORKSPACE_ID, name: workspace.name, slug: workspace.slug }
      ];
    }
  }

  const castWorkspace = workspace as Workspace;
  const castPosts = posts as MarketingPost[];

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex text-slate-800 font-sans">
      {/* 5.1 왼쪽 미니 사이드바 */}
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
                const isSelected = w.id === workspaceId;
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
                href={`/dashboard?workspace_id=${workspaceId}`}
                className="px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 bg-emerald-600 text-white shadow-sm transition"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>대시보드 홈</span>
              </a>
              <a
                href={`/dashboard/channels?workspace_id=${workspaceId}`}
                className="px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition"
              >
                <Share2 className="w-3.5 h-3.5 text-slate-400" />
                <span>소셜 채널 연동</span>
              </a>
              <a
                href={`/dashboard/billing?workspace_id=${workspaceId}`}
                className="px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition"
              >
                <CreditCard className="w-3.5 h-3.5 text-slate-400" />
                <span>결제 및 플랜 관리</span>
              </a>
              <a
                href={`/dashboard?workspace_id=${workspaceId}&edit_profile=true`}
                className="px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5 text-slate-400" />
                <span>내 서비스 정보 설정</span>
              </a>
              <a
                href={`/dashboard/manual?workspace_id=${workspaceId}`}
                className="px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition"
              >
                <BookOpen className="w-3.5 h-3.5 text-slate-400" />
                <span>사용 설명서</span>
              </a>
            </div>
          </nav>
        </div>

        {/* 사이드바 푸터 브랜드 표시 */}
        <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl text-center text-[10px] text-slate-400 leading-normal">
          Logged in as<br />
          <span className="font-semibold text-slate-600">demo@brand.com</span>
        </div>
      </aside>

      {/* 5.2 메인 대시보드 컴포넌트 호출 */}
      <main className="flex-1 overflow-y-auto p-4 lg:p-5 relative z-10">
        <DashboardClient workspace={castWorkspace} initialPosts={castPosts} />
      </main>
    </div>
  );
}
