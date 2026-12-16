import React from 'react';
import { supabaseAdmin } from '../../../lib/supabase/admin';
import type { SocialAccount } from '../../../lib/marketing/types';
import ChannelsClient from './ChannelsClient';

interface PageProps {
  searchParams: Promise<{
    workspace_id?: string;
  }>;
}

// 데모 전용 표준 UUID 고정
const DEMO_WORKSPACE_ID = '00000000-0000-0000-0000-000000000001';

const isUuid = (val: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);

// 0단계: 백엔드 오류 혹은 RLS 권한 거부 상황 대비 데모용 최고품질 폴백 데이터 정의
const MOCK_DEMO_WORKSPACE_MINI = {
  id: DEMO_WORKSPACE_ID,
  name: '코드크래프트 (Demo Mode)',
  slug: 'code-craft',
};

const MOCK_SOCIAL_ACCOUNTS: SocialAccount[] = [
  {
    id: '00000000-0000-0000-0000-000000000201',
    workspace_id: DEMO_WORKSPACE_ID,
    platform: 'threads',
    account_name: '@mock_code_craft_threads',
    platform_user_id: 'mock_user_threads',
    access_token: 'mock_token_threads_secret',
    is_connected: true,
    updated_at: new Date().toISOString()
  },
  {
    id: '00000000-0000-0000-0000-000000000202',
    workspace_id: DEMO_WORKSPACE_ID,
    platform: 'instagram',
    account_name: '@mock_code_craft_instagram',
    platform_user_id: 'mock_user_instagram',
    access_token: 'mock_token_instagram_secret',
    is_connected: true,
    updated_at: new Date().toISOString()
  },
  {
    id: '00000000-0000-0000-0000-000000000203',
    workspace_id: DEMO_WORKSPACE_ID,
    platform: 'youtube',
    account_name: '@mock_code_craft_youtube',
    platform_user_id: 'mock_user_youtube',
    access_token: 'mock_token_youtube_secret',
    is_connected: true,
    updated_at: new Date().toISOString()
  },
  {
    id: '00000000-0000-0000-0000-000000000204',
    workspace_id: DEMO_WORKSPACE_ID,
    platform: 'tiktok',
    account_name: '@mock_code_craft_tiktok',
    platform_user_id: 'mock_user_tiktok',
    access_token: 'mock_token_tiktok_secret',
    is_connected: true,
    updated_at: new Date().toISOString()
  }
];

/**
 * 소셜 채널 연동 현황 및 OAuth 가상 연동 제어판 (Server Component)
 * - DB 조회 장애 혹은 RLS 권한 거부 시, 중단 없는 고품질 모의 환경(Fallback Mode)으로 자동 우회 처리합니다.
 */
export default async function ChannelsPage({ searchParams }: PageProps) {
  const { workspace_id } = await searchParams;

  let activeWorkspaceId = workspace_id;
  if (!activeWorkspaceId || !isUuid(activeWorkspaceId)) {
    activeWorkspaceId = DEMO_WORKSPACE_ID;
  }

  let workspace: { id: string; name: string; slug: string } | null = null;
  let accounts: SocialAccount[] = [];
  let allWorkspaces: { id: string; name: string; slug: string }[] = [];

  try {
    // 1. 워크스페이스 조회
    const { data: fetchedWorkspace, error: wError } = await supabaseAdmin
      .from('workspaces')
      .select('id, name, slug')
      .eq('id', activeWorkspaceId)
      .single();

    if (wError || !fetchedWorkspace) {
      throw wError || new Error('Workspace not found');
    }

    workspace = fetchedWorkspace as { id: string; name: string; slug: string };

    // 2. 해당 워크스페이스의 전체 소셜 채널 연동 정보 조회
    const { data: fetchedAccounts, error: sError = null } = await supabaseAdmin
      .from('social_accounts')
      .select('*')
      .eq('workspace_id', activeWorkspaceId);

    if (sError) {
      throw sError;
    }

    accounts = (fetchedAccounts || []) as SocialAccount[];

    // 3. 모든 워크스페이스 목록 조회 (사이드바 셀렉터 연동용)
    const { data: fetchedWorkspaces, error: allWError } = await supabaseAdmin
      .from('workspaces')
      .select('id, name, slug');

    if (allWError) {
      throw allWError;
    }

    allWorkspaces = fetchedWorkspaces || [];

  } catch (error: any) {
    console.warn('[CHANNELS EXCEPTION] Database connection failed or RLS denied access. Falling back to mock data:', error?.message || error);
    
    const fs = require('fs');
    const path = require('path');
    const workspaceFile = path.join(process.cwd(), 'src/app/dashboard/demo_workspace_fallback.json');
    
    let localWorkspace: { id: string; name: string; slug?: string } | null = null;
    if (fs.existsSync(workspaceFile)) {
      try {
        localWorkspace = JSON.parse(fs.readFileSync(workspaceFile, 'utf8'));
      } catch (e) {
        console.error('Failed to parse local fallback workspace:', e);
      }
    }

    const fallbackWorkspace = localWorkspace
      ? {
          id: localWorkspace.id || DEMO_WORKSPACE_ID,
          name: localWorkspace.name || MOCK_DEMO_WORKSPACE_MINI.name,
          slug: 'slug' in localWorkspace && localWorkspace.slug
            ? localWorkspace.slug
            : MOCK_DEMO_WORKSPACE_MINI.slug,
        }
      : MOCK_DEMO_WORKSPACE_MINI;
    workspace = fallbackWorkspace;
    accounts = MOCK_SOCIAL_ACCOUNTS;
    activeWorkspaceId = DEMO_WORKSPACE_ID;
    const fallbackRef = fallbackWorkspace as { id: string; name: string; slug?: string | null };
    allWorkspaces = [
      {
        id: DEMO_WORKSPACE_ID,
        name: fallbackRef.name,
        slug: fallbackRef.slug || (fallbackRef as { id: string }).id,
      },
    ];
  }

  if (!workspace) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center text-slate-600 text-sm">
        워크스페이스를 불러올 수 없습니다. <a href="/login" className="text-indigo-600 font-bold ml-1 underline">로그인</a> 후 다시 시도해 주세요.
      </div>
    );
  }

  const castAccounts = accounts as SocialAccount[];

  const wsQuery = `workspace_id=${activeWorkspaceId}`;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans">
      <header className="bg-white/95 backdrop-blur border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href={`/dashboard?${wsQuery}`} className="shrink-0 text-sm sm:text-base font-extrabold tracking-tight text-slate-900">
            AI Marketing <span className="text-indigo-600">Team</span>
          </a>
          <nav className="hidden md:flex items-center gap-1 text-sm font-semibold">
            <a href={`/dashboard?${wsQuery}`} className="px-3 py-1.5 rounded-lg text-slate-600 hover:text-indigo-600 hover:bg-slate-50 transition">콘텐츠 관리</a>
            <a href={`/dashboard/channels?${wsQuery}`} className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700">채널 연동</a>
            <a href={`/dashboard/billing?${wsQuery}`} className="px-3 py-1.5 rounded-lg text-slate-600 hover:text-indigo-600 hover:bg-slate-50 transition">요금제·결제</a>
            <a href={`/dashboard/manual?${wsQuery}`} className="px-3 py-1.5 rounded-lg text-slate-600 hover:text-indigo-600 hover:bg-slate-50 transition">사용 가이드</a>
          </nav>
          <span className="text-xs font-semibold text-slate-500 truncate max-w-[160px]" title={`${(allWorkspaces || []).length}개 워크스페이스`}>
            {workspace.name}
          </span>
        </div>
        <div className="md:hidden border-t border-slate-100 px-4 py-2 flex gap-1 overflow-x-auto text-xs font-semibold">
          <a href={`/dashboard?${wsQuery}`} className="px-3 py-1.5 rounded-lg text-slate-600 whitespace-nowrap">콘텐츠 관리</a>
          <a href={`/dashboard/channels?${wsQuery}`} className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 whitespace-nowrap">채널 연동</a>
          <a href={`/dashboard/billing?${wsQuery}`} className="px-3 py-1.5 rounded-lg text-slate-600 whitespace-nowrap">요금제·결제</a>
          <a href={`/dashboard/manual?${wsQuery}`} className="px-3 py-1.5 rounded-lg text-slate-600 whitespace-nowrap">사용 가이드</a>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">소셜 미디어 플랫폼 연동 현황</h1>
          <p className="text-xs text-slate-500 mt-1">
            현재 가동 중인 소셜 서비스 계정의 연동 상태를 확인하고 신규 채널 및 가상 OAuth 인증을 부여합니다.
          </p>
        </div>
        <ChannelsClient workspaceId={activeWorkspaceId} initialAccounts={castAccounts} />
      </main>
    </div>
  );
}
