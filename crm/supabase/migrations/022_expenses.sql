-- 022: 지출 장부 (2026-12 사용자 요청: 총매출 대비 제품비·마케팅·월세관리비·세금·기타잡비 비중, 현금 지출 비중)
--
--   - 권한은 매출(payments)과 같다: 대표·관리자만 조회·입력·수정·삭제 (직원은 조회도 불가)
--   - 구독이 끝난 매장은 쓰기 차단(조회는 가능) — 다른 매장 데이터와 같은 RESTRICTIVE 정책
--   - 변경은 감사 로그에 자동 기록 (금액·메모 값은 남기지 않고 바뀐 칸 이름만)
--
-- 되돌리기: drop table public.expenses;

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  spent_on date not null,
  category text not null check (category in ('product', 'marketing', 'rent', 'tax', 'etc')),
  method text not null default 'card' check (method in ('card', 'cash', 'transfer')),
  amount integer not null check (amount > 0 and amount <= 1000000000),
  memo text check (char_length(memo) <= 200),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index expenses_business_spent_on_idx on public.expenses (business_id, spent_on);

alter table public.expenses enable row level security;
revoke all on table public.expenses from anon;

create policy expenses_managers on public.expenses for all to authenticated
  using (business_id = public.current_business_id() and public.has_role(array['owner','manager']::staff_role[]))
  with check (business_id = public.current_business_id() and public.has_role(array['owner','manager']::staff_role[]));
create policy expenses_sub_insert on public.expenses as restrictive for insert to authenticated
  with check (public.business_is_writable(business_id));
create policy expenses_sub_update on public.expenses as restrictive for update to authenticated
  using (public.business_is_writable(business_id)) with check (public.business_is_writable(business_id));
create policy expenses_sub_delete on public.expenses as restrictive for delete to authenticated
  using (public.business_is_writable(business_id));

create trigger audit_expenses after insert or update or delete on public.expenses
  for each row execute function public.audit_row_change('expense', 'business_id');
