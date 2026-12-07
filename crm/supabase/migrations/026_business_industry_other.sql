-- 026: 업종 "기타"를 고른 매장이 직접 적는 업종 이름 (2026-12 사용자 요청)
-- industry = 'etc' 일 때만 앱이 값을 저장하고, 다른 업종을 고르면 비운다.
--
-- 되돌리기: revoke update (industry_other) on public.businesses from authenticated;
--          alter table public.businesses drop column industry_other;

alter table public.businesses
  add column industry_other text check (char_length(industry_other) between 1 and 30);
grant update (industry_other) on public.businesses to authenticated;
