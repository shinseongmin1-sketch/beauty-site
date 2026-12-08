-- 021: 고객 출생연도 (2026-12 사용자 요청: 연령별 매출 통계 · 연령별 이탈 분석)
--
--   - 선택 입력. 비어 있으면 통계에서 "미입력"으로 센다.
--   - 생일 전체가 아니라 연도만 저장한다 (연령대 계산에 충분, 개인정보 최소 수집).
--   - 번호가 021인 이유: 012~020은 정기결제 브랜치가 쓰고 있다(운영 미적용). 적용 순서는 서로 무관하다.
--   - 기존 RLS(customers_rw)·권한·감사 트리거가 그대로 적용된다.
--
-- 되돌리기: alter table public.customers drop column birth_year;

alter table public.customers
  add column birth_year smallint check (birth_year between 1900 and 2100);
