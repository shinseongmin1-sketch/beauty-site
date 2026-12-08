-- 025: 영상 자료실 (2026-12 사용자 요청)
--   - 관리·마케팅 영상: 업종별로 보이고, "유료" 영상은 영상 이용권이 있는 매장만 재생
--   - 기기·제품 활용 영상: 그 제품의 구매 인증이 승인된 매장만 재생
--   - 영상·제품·이용권·인증 승인은 매니온 운영자(platform_admins)만 관리한다.
--
-- 보안
--   - 영상 주소(video_url)는 브라우저 권한(authenticated)으로 직접 읽을 수 없다(컬럼 권한 없음).
--     재생 화면은 video_play_url() 함수가 이 매장의 권한(업종·이용권·구매 인증)을 확인한 뒤에만 주소를 돌려준다.
--   - 구매 인증 신청은 대표·관리자만, 상태는 항상 "대기"로만 만들 수 있고 승인·반려는 운영자만 한다.
--   - 이용권·인증 변경은 감사 로그에 남는다.
--
-- 되돌리기: drop table public.product_verifications, public.business_video_access, public.videos, public.products cascade;
--          drop function public.video_play_url(uuid);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  description text check (char_length(description) <= 1000),
  industries text[] not null default '{}' check (industries <@ array['hair', 'nail', 'skin', 'pet', 'lash', 'etc']::text[]),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.products enable row level security;
revoke all on table public.products from anon;
create policy products_read on public.products for select to authenticated using (active or public.is_platform_admin());
create policy products_admin_write on public.products for all to authenticated
  using (public.is_platform_admin()) with check (public.is_platform_admin());

create table public.videos (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 100),
  description text check (char_length(description) <= 2000),
  kind text not null check (kind in ('management', 'marketing', 'product')),
  is_paid boolean not null default true,
  product_id uuid references public.products(id) on delete restrict,
  industries text[] not null default '{}' check (industries <@ array['hair', 'nail', 'skin', 'pet', 'lash', 'etc']::text[]),
  instructor text check (char_length(instructor) <= 50),
  video_url text not null check (video_url ~ '^https://[^[:space:]]+$' and char_length(video_url) <= 500),
  published boolean not null default false,
  created_at timestamptz not null default now(),
  check ((kind = 'product') = (product_id is not null))
);
create index videos_published_idx on public.videos (published, created_at desc);
alter table public.videos enable row level security;
revoke all on table public.videos from anon, authenticated;
-- 영상 주소를 뺀 컬럼만 읽기 허용, 쓰기는 운영자 정책으로만
grant select (id, title, description, kind, is_paid, product_id, industries, instructor, published, created_at) on public.videos to authenticated;
grant insert (title, description, kind, is_paid, product_id, industries, instructor, video_url, published),
      update (title, description, kind, is_paid, product_id, industries, instructor, video_url, published),
      delete on public.videos to authenticated;

-- 이 사용자의 매장 업종에 맞는 영상인지
create or replace function public.video_targets_me(p_industries text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select cardinality(p_industries) = 0
      or exists (select 1 from businesses b where b.id = public.current_business_id() and b.industry = any (p_industries))
$$;
revoke all on function public.video_targets_me(text[]) from public, anon;
grant execute on function public.video_targets_me(text[]) to authenticated;

create policy videos_read on public.videos for select to authenticated
  using (public.is_platform_admin() or (published and public.current_business_id() is not null and public.video_targets_me(industries)));
create policy videos_admin_write on public.videos for all to authenticated
  using (public.is_platform_admin()) with check (public.is_platform_admin());

-- 매장별 유료 영상 이용권 (지금은 운영자가 부여, 정기결제 적용 후 결제와 연결)
create table public.business_video_access (
  business_id uuid primary key references public.businesses(id) on delete cascade,
  expires_at timestamptz,
  note text check (char_length(note) <= 200),
  granted_by uuid default auth.uid() references auth.users(id) on delete set null,
  granted_at timestamptz not null default now()
);
alter table public.business_video_access enable row level security;
revoke all on table public.business_video_access from anon;
create policy bva_read on public.business_video_access for select to authenticated
  using (business_id = public.current_business_id() or public.is_platform_admin());
create policy bva_admin_write on public.business_video_access for all to authenticated
  using (public.is_platform_admin()) with check (public.is_platform_admin());
create trigger audit_business_video_access after insert or update or delete on public.business_video_access
  for each row execute function public.audit_row_change('video_access', 'business_id');

-- 제품 구매 인증
create table public.product_verifications (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null default public.current_business_id() references public.businesses(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  proof text not null check (char_length(proof) between 2 and 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_note text check (char_length(admin_note) <= 200),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
-- 같은 제품에 대기·승인 상태 신청은 매장당 하나 (반려되면 다시 신청 가능)
create unique index product_verifications_open_uniq on public.product_verifications (business_id, product_id)
  where status in ('pending', 'approved');
alter table public.product_verifications enable row level security;
revoke all on table public.product_verifications from anon, authenticated;
grant select on public.product_verifications to authenticated;
grant insert (product_id, proof) on public.product_verifications to authenticated;
grant update (status, admin_note, reviewed_by, reviewed_at) on public.product_verifications to authenticated;
grant delete on public.product_verifications to authenticated;
create policy pv_read on public.product_verifications for select to authenticated
  using (business_id = public.current_business_id() or public.is_platform_admin());
create policy pv_request on public.product_verifications for insert to authenticated
  with check (business_id = public.current_business_id() and status = 'pending'
              and public.has_role(array['owner', 'manager']::staff_role[]));
create policy pv_admin_review on public.product_verifications for update to authenticated
  using (public.is_platform_admin()) with check (public.is_platform_admin());
create policy pv_admin_delete on public.product_verifications for delete to authenticated
  using (public.is_platform_admin());
create trigger audit_product_verifications after insert or update or delete on public.product_verifications
  for each row execute function public.audit_row_change('product_verification', 'business_id');

-- 재생 주소: 권한이 있을 때만 돌려준다 (없으면 null)
create or replace function public.video_play_url(p_video uuid)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v videos%rowtype;
  v_biz uuid := public.current_business_id();
begin
  select * into v from videos where id = p_video;
  if not found then return null; end if;
  if public.is_platform_admin() then return v.video_url; end if;
  if v_biz is null or not v.published then return null; end if;
  if not (cardinality(v.industries) = 0
          or exists (select 1 from businesses b where b.id = v_biz and b.industry = any (v.industries))) then
    return null;
  end if;
  if v.kind = 'product' then
    if not exists (select 1 from product_verifications pv
                   where pv.business_id = v_biz and pv.product_id = v.product_id and pv.status = 'approved') then
      return null;
    end if;
  elsif v.is_paid then
    if not exists (select 1 from business_video_access a
                   where a.business_id = v_biz and (a.expires_at is null or a.expires_at > now())) then
      return null;
    end if;
  end if;
  return v.video_url;
end;
$$;
revoke all on function public.video_play_url(uuid) from public, anon;
grant execute on function public.video_play_url(uuid) to authenticated;

-- 운영자 화면: 구매 인증 신청 목록 (매장 이름 포함). 운영자만.
create or replace function public.admin_product_verifications(p_status text default null)
returns table (
  id uuid, business_id uuid, business_name text, product_id uuid, product_name text,
  proof text, status text, admin_note text, created_at timestamptz, reviewed_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public.assert_platform_admin();
  return query
  select pv.id, pv.business_id, b.name, pv.product_id, p.name, pv.proof, pv.status, pv.admin_note, pv.created_at, pv.reviewed_at
  from product_verifications pv
  join businesses b on b.id = pv.business_id
  join products p on p.id = pv.product_id
  where p_status is null or pv.status = p_status
  order by (pv.status = 'pending') desc, pv.created_at desc
  limit 300;
end;
$$;
revoke all on function public.admin_product_verifications(text) from public, anon;
grant execute on function public.admin_product_verifications(text) to authenticated;
