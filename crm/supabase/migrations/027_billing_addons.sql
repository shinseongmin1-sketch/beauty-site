-- 027: 새 요금 (2026-12-07 사용자 결정, VAT 포함, 월간만)
--   기본 월 9,900원(공급 9,000 + VAT 900)
--   + 통계 옵션 월 4,000원(3,636 + 364): 매출통계 · 이탈 고객 분석 · 지출관리
--   + 유료영상 옵션 월 8,000원(7,273 + 727): 영상 자료실의 유료(관리·마케팅) 영상
--   연간 이용권은 없앤다.
--
-- 방식 (012~020 함수 본문은 그대로 두고 표 수준에서 처리):
--   1) subscriptions.addon_stats / addon_videos = 대표가 고른 옵션(다음 결제부터 반영)
--   2) subscription_payments 에 결제가 만들어질 때(BEFORE INSERT) 그 구독의 옵션으로 금액·옵션을 정한다.
--      → 자동결제(billing_claim_due), 카드 직접 결제(billing_start_manual), 간편결제(billing_start_widget) 모두 같은 금액.
--      결제 금액은 CHECK 로도 고정 (브라우저/앱이 금액을 바꿀 수 없음).
--   3) 결제가 성공(paid)하면(AFTER UPDATE) 그 결제의 이용기간 끝까지 옵션 권한을 준다.
--      통계 = subscriptions.stats_until, 유료영상 = business_video_access.expires_at (운영자 수동 부여와 같은 표).
--   4) 통계 권한: 무료체험 중이면 무료, 그 외엔 stats_until 이 남아 있어야 함 (business_has_stats).
--
-- 되돌리기:
--   drop function public.billing_set_addons(boolean, boolean); drop function public.business_has_stats(uuid);
--   drop function public.admin_set_stats_until(uuid, timestamptz); drop function public.admin_get_stats_until(uuid);
--   drop trigger subscription_payments_addons_before on public.subscription_payments; drop trigger subscription_payments_addons_after on public.subscription_payments;
--   drop function public.billing_payment_apply_addons(); drop function public.billing_payment_grant_addons();
--   alter table public.subscription_payments drop constraint subscription_payments_price_check, drop column addon_stats, drop column addon_videos;
--   (그 뒤 012 의 10,000/110,000 CHECK 와 billing_price 를 다시 만든다)
--   alter table public.subscriptions drop constraint subscriptions_billing_cycle_monthly;
--   alter table public.subscriptions drop column addon_stats, drop column addon_videos, drop column stats_until;

alter table public.subscriptions
  add column addon_stats boolean not null default false,
  add column addon_videos boolean not null default false,
  add column stats_until timestamptz;

alter table public.subscription_payments
  add column addon_stats boolean not null default false,
  add column addon_videos boolean not null default false;
grant select (addon_stats, addon_videos) on public.subscription_payments to authenticated;

-- 옛 고정 가격 CHECK(10,000/110,000) 제거
do $$
declare c text;
begin
  for c in select conname from pg_constraint
           where conrelid = 'public.subscription_payments'::regclass and contype = 'c'
             and pg_get_constraintdef(oid) like '%110000%'
  loop
    execute format('alter table public.subscription_payments drop constraint %I', c);
  end loop;
end $$;

alter table public.subscription_payments add constraint subscription_payments_price_check check (
  billing_cycle = 'monthly'
  and amount = 9900 + (case when addon_stats then 4000 else 0 end) + (case when addon_videos then 8000 else 0 end)
  and supply_amount = 9000 + (case when addon_stats then 3636 else 0 end) + (case when addon_videos then 7273 else 0 end)
  and vat_amount = 900 + (case when addon_stats then 364 else 0 end) + (case when addon_videos then 727 else 0 end)
);

-- 기본 가격(월간만). 연간은 행이 없어 결제가 만들어지지 않는다(위 CHECK 도 monthly 만 허용).
create or replace function public.billing_price(p_cycle text, out amount int, out supply_amount int, out vat_amount int, out period interval, out order_name text)
language sql
immutable
as $$
  select v.a, v.s, v.t, v.p, v.n from (values
    ('monthly', 9900, 9000, 900, interval '1 month', '매니온 월 이용료')
  ) v(c, a, s, t, p, n) where v.c = p_cycle
$$;
revoke all on function public.billing_price(text) from public, anon, authenticated;

-- 옵션 포함 금액 (앱 lib/billing/plans.ts 와 같아야 함)
create or replace function public.billing_addon_price(p_stats boolean, p_videos boolean,
  out amount int, out supply_amount int, out vat_amount int)
language sql
immutable
as $$
  select 9900 + (case when p_stats then 4000 else 0 end) + (case when p_videos then 8000 else 0 end),
         9000 + (case when p_stats then 3636 else 0 end) + (case when p_videos then 7273 else 0 end),
         900 + (case when p_stats then 364 else 0 end) + (case when p_videos then 727 else 0 end)
$$;
revoke all on function public.billing_addon_price(boolean, boolean) from public, anon;
grant execute on function public.billing_addon_price(boolean, boolean) to authenticated;

-- 결제가 만들어질 때: 구독에서 고른 옵션으로 금액을 정한다 (호출한 함수가 넣은 금액은 무시)
create or replace function public.billing_payment_apply_addons()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_stats boolean;
  v_videos boolean;
  v_price record;
begin
  select s.addon_stats, s.addon_videos into v_stats, v_videos from subscriptions s where s.id = new.subscription_id;
  new.addon_stats := coalesce(v_stats, false);
  new.addon_videos := coalesce(v_videos, false);
  select * into v_price from public.billing_addon_price(new.addon_stats, new.addon_videos);
  new.amount := v_price.amount;
  new.supply_amount := v_price.supply_amount;
  new.vat_amount := v_price.vat_amount;
  return new;
end;
$$;
revoke all on function public.billing_payment_apply_addons() from public, anon, authenticated;
create trigger subscription_payments_addons_before
  before insert on public.subscription_payments
  for each row execute function public.billing_payment_apply_addons();

-- 결제 성공 시: 그 결제의 이용기간 끝까지 옵션 권한
create or replace function public.billing_payment_grant_addons()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status = 'paid' and old.status is distinct from 'paid' and new.period_end is not null then
    if new.addon_stats then
      update subscriptions
        set stats_until = greatest(coalesce(stats_until, new.period_end), new.period_end), updated_at = now()
        where id = new.subscription_id;
    end if;
    if new.addon_videos then
      insert into business_video_access (business_id, expires_at, note, granted_by)
      values (new.business_id, new.period_end, '구독 결제 (유료영상 옵션)', null)
      on conflict (business_id) do update
        set expires_at = case when business_video_access.expires_at is null then null   -- 운영자가 준 무기한은 유지
                              else greatest(business_video_access.expires_at, excluded.expires_at) end,
            note = case when business_video_access.expires_at is null then business_video_access.note else excluded.note end,
            granted_at = now();
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.billing_payment_grant_addons() from public, anon, authenticated;
create trigger subscription_payments_addons_after
  after update of status on public.subscription_payments
  for each row execute function public.billing_payment_grant_addons();

-- 대표: 옵션 선택 (다음 결제부터 반영). 진행 중인 결제가 있으면 끝난 뒤에 바꾼다.
create or replace function public.billing_set_addons(p_stats boolean, p_videos boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_business uuid;
  v_role staff_role;
  v_sub_id uuid;
begin
  select p.business_id, p.role into v_business, v_role from profiles p where p.id = auth.uid();
  if v_business is null or v_role is distinct from 'owner' then raise exception 'forbidden' using errcode = '42501'; end if;
  select s.id into v_sub_id from subscriptions s where s.business_id = v_business for update;
  if v_sub_id is null then raise exception 'subscription_not_found' using errcode = 'P0002'; end if;
  if exists (select 1 from subscription_payments p where p.subscription_id = v_sub_id and p.status = 'pending') then
    raise exception 'payment_in_progress' using errcode = '23505';
  end if;
  update subscriptions
    set addon_stats = coalesce(p_stats, false), addon_videos = coalesce(p_videos, false), updated_at = now()
    where id = v_sub_id;
end;
$$;
revoke all on function public.billing_set_addons(boolean, boolean) from public, anon;
grant execute on function public.billing_set_addons(boolean, boolean) to authenticated;

-- 통계 옵션 권한: 무료체험 중 무료, 그 외엔 결제(또는 운영자 부여)한 기간 안
create or replace function public.business_has_stats(p_business uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((
    select (s.status = 'trial' and s.trial_ends_at > now())
        or (s.status <> 'suspended' and s.stats_until > now())
    from subscriptions s where s.business_id = p_business
  ), false)
$$;
revoke all on function public.business_has_stats(uuid) from public, anon;
grant execute on function public.business_has_stats(uuid) to authenticated;

-- 운영자: 통계 옵션 기간 직접 부여/회수 (고객센터로 판매한 경우 등). null = 회수
create or replace function public.admin_set_stats_until(p_business uuid, p_until timestamptz)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.assert_platform_admin();
  update subscriptions set stats_until = p_until, updated_at = now() where business_id = p_business;
  if not found then raise exception 'subscription_not_found' using errcode = 'P0002'; end if;
end;
$$;
revoke all on function public.admin_set_stats_until(uuid, timestamptz) from public, anon;
grant execute on function public.admin_set_stats_until(uuid, timestamptz) to authenticated;

-- 연간 이용권 없음: 구독의 결제 주기는 월간만
alter table public.subscriptions add constraint subscriptions_billing_cycle_monthly
  check (billing_cycle is null or billing_cycle = 'monthly');

-- 운영자: 통계 옵션 기간 조회 (사업장 상세 화면용)
create or replace function public.admin_get_stats_until(p_business uuid)
returns timestamptz
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  perform public.assert_platform_admin();
  return (select s.stats_until from subscriptions s where s.business_id = p_business);
end;
$$;
revoke all on function public.admin_get_stats_until(uuid) from public, anon;
grant execute on function public.admin_get_stats_until(uuid) to authenticated;
