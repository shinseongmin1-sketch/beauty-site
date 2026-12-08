-- 024: 매장 업종 + 본사 소식지 (2026-12 사용자 요청: 월별 프로모션·교육일정·지역소식 수신)
--
-- 1) businesses.industry: 매장 업종(미용실/네일/피부/애견미용/속눈썹·반영구/기타). 대표가 기본 설정에서 고른다.
--    소식·영상을 업종별로 골라 보여주는 데 쓴다.
-- 2) news_posts: 매니온 운영자(platform_admins)만 쓰고, 매장 사용자(전 직급)는 자기 매장 대상 글만 읽는다.
--    대상: target_industries 가 비어 있으면 전체 업종, target_region 이 있으면 매장 주소에 그 글자가 들어간 매장만.
-- 3) news_reads: 사용자별 읽음 표시(안 읽은 소식 개수 배지용). 본인 행만.
--
-- 되돌리기: drop table public.news_reads; drop table public.news_posts;
--          revoke update (industry) on public.businesses from authenticated; alter table public.businesses drop column industry;

alter table public.businesses
  add column industry text check (industry in ('hair', 'nail', 'skin', 'pet', 'lash', 'etc'));
grant update (industry) on public.businesses to authenticated;

create table public.news_posts (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('promotion', 'education', 'local', 'notice')),
  title text not null check (char_length(title) between 1 and 100),
  body text not null check (char_length(body) between 1 and 5000),
  link_url text check (link_url ~ '^https://[^[:space:]]+$' and char_length(link_url) <= 500),
  target_industries text[] not null default '{}'
    check (target_industries <@ array['hair', 'nail', 'skin', 'pet', 'lash', 'etc']::text[]),
  target_region text check (char_length(target_region) between 1 and 30),
  published_at timestamptz not null default now(),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index news_posts_published_idx on public.news_posts (published_at desc);
alter table public.news_posts enable row level security;
revoke all on table public.news_posts from anon;

-- 이 글이 로그인한 사용자의 매장 대상인지 (업종·지역)
create or replace function public.news_targets_me(p_industries text[], p_region text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from businesses b
    where b.id = public.current_business_id()
      and (cardinality(p_industries) = 0 or b.industry = any (p_industries))
      and (p_region is null or coalesce(b.address, '') ilike '%' || p_region || '%')
  )
$$;
revoke all on function public.news_targets_me(text[], text) from public, anon;
grant execute on function public.news_targets_me(text[], text) to authenticated;

create policy news_posts_read on public.news_posts for select to authenticated
  using (public.is_platform_admin() or (published_at <= now() and public.news_targets_me(target_industries, target_region)));
create policy news_posts_admin_write on public.news_posts for all to authenticated
  using (public.is_platform_admin()) with check (public.is_platform_admin());

create table public.news_reads (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  post_id uuid not null references public.news_posts(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
alter table public.news_reads enable row level security;
revoke all on table public.news_reads from anon;
create policy news_reads_own on public.news_reads for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
