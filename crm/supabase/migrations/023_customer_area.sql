-- 023: 고객 동네 (2026-12 사용자 요청: 동네별 통계)
--   - 선택 입력. "역삼동"처럼 동네 이름만 (상세 주소는 받지 않음, 개인정보 최소 수집)
--   - 통계는 입력값을 앞뒤 공백 제거 후 그대로 묶는다. 비어 있으면 "미입력"
--
-- 되돌리기: alter table public.customers drop column area;

alter table public.customers
  add column area text check (char_length(area) between 1 and 30);
