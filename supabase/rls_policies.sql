-- -------------------------------------------------------------
-- Supabase Row Level Security (RLS) Policies Migration Script
-- -------------------------------------------------------------

-- 1. RLS 활성화
alter table public.workspaces enable row level security;
alter table public.social_accounts enable row level security;
alter table public.marketing_posts enable row level security;

-- 기존 정책들 정리 (멱등성 확보)
drop policy if exists "Workspaces: owner insert" on public.workspaces;
drop policy if exists "Workspaces: owner/public select" on public.workspaces;
drop policy if exists "Workspaces: owner update" on public.workspaces;
drop policy if exists "Workspaces: owner delete" on public.workspaces;

drop policy if exists "Social Accounts: owner select" on public.social_accounts;
drop policy if exists "Social Accounts: owner insert" on public.social_accounts;
drop policy if exists "Social Accounts: owner update" on public.social_accounts;
drop policy if exists "Social Accounts: owner delete" on public.social_accounts;

drop policy if exists "Marketing Posts: owner/public select" on public.marketing_posts;
drop policy if exists "Marketing Posts: owner insert" on public.marketing_posts;
drop policy if exists "Marketing Posts: owner update" on public.marketing_posts;
drop policy if exists "Marketing Posts: owner delete" on public.marketing_posts;

-- 2. 순환 참조(Infinite Recursion)를 완벽히 격리하기 위한 Security Definer 헬퍼 함수 정의
-- security definer 함수는 생성자의 권한(일반적으로 postgres/bypassrls)으로 실행되므로 
-- 함수 내부 쿼리는 RLS를 호출하지 않아 순환 조회를 발생시키지 않습니다.
create or replace function public.is_workspace_owner(workspace_id uuid)
returns boolean as $$
begin
  -- 로그인하지 않은 사용자는 무조건 false
  if auth.uid() is null then
    return false;
  end if;
  
  return exists (
    select 1 from public.workspaces
    where workspaces.id = workspace_id
    and workspaces.owner_id = (auth.uid())::text
  );
end;
$$ language plpgsql security definer;

-- 3. workspaces 테이블 정책 정의
create policy "Workspaces: owner insert"
on public.workspaces
for insert
with check ( (auth.uid())::text = owner_id );

create policy "Workspaces: owner/public select"
on public.workspaces
for select
using (
  -- 소유자이거나
  (auth.uid())::text = owner_id
  or
  -- 해당 워크스페이스에 발행완료된 포스트가 1개라도 있는 경우 비로그인 방문자도 노출
  exists (
    select 1 from public.marketing_posts
    where marketing_posts.workspace_id = workspaces.id
    and marketing_posts.status = 'published'
  )
);

create policy "Workspaces: owner update"
on public.workspaces
for update
using ( (auth.uid())::text = owner_id )
with check ( (auth.uid())::text = owner_id );

create policy "Workspaces: owner delete"
on public.workspaces
for delete
using ( (auth.uid())::text = owner_id );


-- 4. social_accounts 테이블 정책 정의 (오직 소유자만 관리 가능, 외부 비로그인 노출 불가)
create policy "Social Accounts: owner select"
on public.social_accounts
for select
using ( public.is_workspace_owner(workspace_id) );

create policy "Social Accounts: owner insert"
on public.social_accounts
for insert
with check ( public.is_workspace_owner(workspace_id) );

create policy "Social Accounts: owner update"
on public.social_accounts
for update
using ( public.is_workspace_owner(workspace_id) )
with check ( public.is_workspace_owner(workspace_id) );

create policy "Social Accounts: owner delete"
on public.social_accounts
for delete
using ( public.is_workspace_owner(workspace_id) );


-- 5. marketing_posts 테이블 정책 정의
create policy "Marketing Posts: owner/public select"
on public.marketing_posts
for select
using (
  -- 소유자이거나
  public.is_workspace_owner(workspace_id)
  or
  -- 최종 발행 완료된 상태인 기사들은 비로그인 방문자도 노출 (자체 SEO 블로그 가이드용)
  status = 'published'
);

create policy "Marketing Posts: owner insert"
on public.marketing_posts
for insert
with check ( public.is_workspace_owner(workspace_id) );

create policy "Marketing Posts: owner update"
on public.marketing_posts
for update
using ( public.is_workspace_owner(workspace_id) )
with check ( public.is_workspace_owner(workspace_id) );

create policy "Marketing Posts: owner delete"
on public.marketing_posts
for delete
using ( public.is_workspace_owner(workspace_id) );
