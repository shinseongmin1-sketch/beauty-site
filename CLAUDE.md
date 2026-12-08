# 매니온 프로젝트 작업 안내 (Claude Code용)

이 저장소는 공개(PUBLIC)입니다. 토큰·비밀키·운영 DB 주소·고객 데이터를 파일이나 커밋에 절대 넣지 마세요.

## 구성
- 루트(`index.html`, `style.css`, `app.js`): 매니온 소개 홈페이지. Vercel 프로젝트 `beauty-site`, GitHub 연동, **master push = 즉시 운영 배포**.
- `crm/`: 예약관리 CRM (Next.js 16 + Supabase + 토스페이먼츠). Vercel 프로젝트 `beauty-site-crm`, GitHub 미연동(CLI 배포만), 서버 리전 icn1(서울, 2026-10-20 bom1에서 변경).
- `desktop-app/`: CRM 웹을 여는 Electron 앱. 주소가 `main.js`에 고정됨.

## 홈페이지 개발 → 운영 흐름 (2026-10-21 사용자 지시)
- 홈페이지 수정은 `dev` 브랜치(master에서 분기)에서만 한다. push하면 Vercel 미리보기 `https://beauty-site-git-dev-shinseongmin1-1180s-projects.vercel.app`(Vercel 로그인 필요)에 자동 반영. 같은 커밋만 있는 새 브랜치는 Vercel이 빌드하지 않음.
- 사용자가 미리보기 확인 후 "운영 배포" 승인 → dev를 master에 합쳐 push = manion.kr 반영. master에 직접 수정 금지.
- CRM은 GitHub 미연동이라 이 흐름에 해당 없음(별도 개발 미리보기 필요 시 따로 마련).
- 홈페이지 구조(2026-10-22 운영 반영): 메인 `index.html` + `features/pricing/review/faq/support.html`. 헤더·푸터·아이콘 스프라이트가 6개 파일에 **똑같이 복사**돼 있으므로 메뉴·푸터 수정 시 6개 모두 고친다. 현재 메뉴는 `class="active"`로 표시.
- (2026-10-22 운영 배포 완료) 홈페이지 메뉴별 페이지 분리, 새로고침 시 맨 위, 상단 원격지원 메뉴 삭제, **CRM 홈 화면 앱(PWA: manifest·아이콘·apple meta, `crm/` 변경 포함)** + 홈페이지 "스마트폰·태블릿 앱" 안내. 배포 순서(승인 후): dev→master push(홈페이지 반영) → **같은 master로 CRM API 배포**(앱 안내 문구가 CRM 배포 없이 나가면 안 됨) → manion.kr·app.manion.kr/manifest.webmanifest 확인. 결제 브랜치는 나중에 master를 병합해 PWA 변경을 받는다.
- (2026-10-21 운영 배포 완료) dev에 쌓였던 것: 새 로고·파비콘, CRM 기준 문구 개편, Windows 다운로드 버튼(최신 Release .exe 자동 연결), 데스크톱 v1.0.3(이름 매니온·새 아이콘·`Manion-Setup-<버전>.exe`·userData는 `%APPDATA%\예약관리` 고정). 배포 순서(승인 후): dev→master 병합 push → Actions `Desktop release` 실행 → latest.yml·exe 확인 → 사용자 PC에서 업데이트 후 로그인 유지·바로가기 이름 확인.

## 작업 규칙 (사용자 지시)
- 수정·커밋·push·배포·운영 접근은 사용자가 단계별로 지시할 때만 한다.
- 홈페이지는 사용자 승인 없이 수정하지 않는다. 기본 작업 범위는 `crm/`.
- 운영 DB에는 테스트 프로젝트에서 검증한 뒤에만 적용한다.
- `crm/dev-error.txt`는 수정·삭제·커밋 금지.
- 응답은 한국어로, 결과부터 짧게.

## 도메인 (2026-10-20 연결 완료)
- `manion.kr` → beauty-site (홈페이지), `www.manion.kr` → manion.kr 308 리다이렉트
- `app.manion.kr` → beauty-site-crm (CRM)
- 기존 `beauty-site-steel.vercel.app`, `beauty-site-crm.vercel.app`은 유지 (데스크톱 앱이 옛 주소 사용 중이라 리다이렉트 금지)
- DNS는 가비아 네임서버 유지(A 2개 + CNAME 2개). 네임서버 변경 금지.

### 도메인 남은 단계 (각각 사용자 승인 필요)
1. ~~사용자가 `https://app.manion.kr`에서 로그인·예약·예약결제 직접 확인~~ (2026-10-20 완료)
2. ~~Supabase 운영 Auth Redirect URL·Site URL~~ (2026-10-20 완료. Site URL = `https://app.manion.kr`, 허용 목록 = `https://app.manion.kr/**`, `https://beauty-site-crm.vercel.app/**`)
3. ~~CRM `NEXT_PUBLIC_APP_URL` → `https://app.manion.kr` 후 master 기준 재배포~~ (2026-10-20 완료. 사용자가 재설정 메일 → app.manion.kr/reset-password → 변경 → 로그인 확인). 앞으로도 CRM 운영 배포는 **반드시 master 기준**(git archive + API 배포 스크립트). 이 결제 브랜치에서 배포하면 미적용 결제 코드가 운영에 올라감.
4. ~~홈페이지 `app.js`의 `CRM_APP_URL` → `https://app.manion.kr`~~ (2026-10-20 완료, master `c94c352`, 사용자 확인)
5. 데스크톱 앱 새 버전 — 2026-10-21 v1.0.1 Release 공개(app.manion.kr 열기, 옛 주소도 창 안 허용, origin 정확 비교), 이어서 v1.0.2(창 제목줄에 "  v<버전>" 표시). ✅ 2026-10-21 사용자 PC 제목줄 v1.0.2 확인 = 자동 업데이트 동작 확인. 옛 주소 `beauty-site-crm.vercel.app`은 v1.0.0이 남아 있는 동안 유지.
   - 배포 방법: master에 버전 올린 뒤 GitHub Actions `Desktop release`(.github/workflows/desktop-release.yml, 수동 실행, windows-latest) 실행 → `--publish never` 빌드 후 gh로 exe·blockmap 업로드, latest.yml 마지막. electron-builder 자체 publish는 Release 중복 생성 422로 실패했었음.
   - 보류(사용자 지시): 업데이트 알림/"지금 재시작" 버튼, 업데이트 적용 시간대(새벽) 검토. 현재는 백그라운드 다운로드 → 앱 재시작 시 적용(업무 중 강제 재시작 없음).

## 운영 배포 기록
- 2026-10-20: master `3d5dba6` = 보안 핫픽스(버튼 처리중·비밀번호 규칙·보안 헤더·S-1·S-4) + 로그인/회원가입/비밀번호 찾기 "매니온 홈으로" 링크. CRM 운영 배포 `dpl_GzDZcZgrQipGgT9j6jkJvJhLY1TH` (롤백 대상: 직전 `dpl_29j3FhqmCyLvEwsGDV5FebVDdp3L`). app.manion.kr·옛 주소 모두 확인 완료.
- 2026-10-20: 운영 DB 서울 전환. 같은 master `3d5dba6`, env(URL/ANON/SERVICE_ROLE) 서울 값 + 리전 icn1. CRM 운영 배포 `dpl_82kJZVrJRjfKMFAzcuyCGEAW96jJ` (롤백: env 3개 뭄바이 값 + 리전 bom1로 되돌린 뒤 `dpl_GzDZcZgrQipGgT9j6jkJvJhLY1TH` 재배포/승격). 사용자 로그인·예약 확인, 서울 감사기록 확인 완료.
- 2026-10-20: 도메인 2·3번. Supabase 운영 Site URL·Vercel production `NEXT_PUBLIC_APP_URL`을 `beauty-site-crm.vercel.app` → `https://app.manion.kr`로 변경 후 같은 master `3d5dba6` 재배포 = CRM 운영 배포 `dpl_6KEpLn8RSFEgZ31u2pcJm51eu8Co` (icn1, app.manion.kr·옛 주소 모두 연결). 롤백: 두 값을 옛 주소로 되돌리고 `dpl_82kJZVrJRjfKMFAzcuyCGEAW96jJ` 승격. 재설정 메일(영어 기본 문구)로 비밀번호 변경·로그인 사용자 확인.
- 2026-10-20: 도메인 4번. 홈페이지 master `c94c352` (`app.js` CRM_APP_URL → app.manion.kr), manion.kr 반영·사용자 확인.
- 2026-10-21: 데스크톱 앱 v1.0.1. master `0b969f5`(코드)·`b30bd62`(워크플로 수정), GitHub Release v1.0.1(태그 → `0b969f5`, desktop-app 코드는 두 커밋 동일). latest.yml sha512·크기 = 실제 exe 확인. 롤백: Release v1.0.1 삭제 시 설치된 앱은 v1.0.0 유지(이미 업데이트된 앱은 되돌아가지 않음 → 고칠 땐 v1.0.2로).
- 2026-10-21: 데스크톱 앱 v1.0.2 (master `b9c7e09`, 제목줄 버전 표시). Release v1.0.2 = latest, latest.yml sha512·크기 = 실제 exe 확인. 다음 버전은 v1.0.3.
- 2026-10-21: 홈페이지 묶음 배포 = dev(`18d8102`)를 master로 fast-forward (직전 master `b9c7e09` = 롤백 기준). 새 로고·파비콘, CRM 기준 문구, Windows 다운로드 버튼. manion.kr 반영 확인. 같은 커밋으로 Actions `Desktop release` 실행 → 데스크톱 v1.0.3(이름 매니온, 새 아이콘, `Manion-Setup-1.0.3.exe`).
- 2026-10-22: master `8d1daf5`(dev fast-forward, 직전 `18d8102` = 홈페이지 롤백 기준) = 메뉴별 페이지·새로고침 맨 위·원격지원 메뉴 삭제·홈 화면 앱 안내. 같은 master로 CRM 운영 배포 `dpl_GUBHPyA2TzQDRU58kqww3X18Z5h6`(PWA manifest·아이콘·파비콘, 롤백: `dpl_6KEpLn8RSFEgZ31u2pcJm51eu8Co` 승격). app.manion.kr·옛 주소 manifest 200, Chrome 설치 가능 판정 오류 없음. 참고: `crm/scripts/vercel-api-deploy.mjs`는 master에 없고 결제 브랜치에만 있음(결제 브랜치 체크아웃에서 실행).
- 2026-10-22: master `cf55296` = 예약 등록/수정 폼에 날짜 입력칸(수정 시 예약 자신의 날짜 기본값). CRM 운영 배포 `dpl_AxrzRV532kL4ApqkeyTHPaAUVJWS` (롤백: `dpl_GUBHPyA2TzQDRU58kqww3X18Z5h6` 승격).
- 2026-10-23: master `fcb5598` = 시간대 버그 수정. CRM 운영 배포 `dpl_CYfS8wj2CxuFEwaNZipD37pP7mHw` (롤백: `dpl_AxrzRV532kL4ApqkeyTHPaAUVJWS` 승격).
- 2026-10-23: master `97c182e` = 로그인 화면 [자동로그인] 체크박스(체크 안 하면 Supabase 인증 쿠키를 세션 쿠키로, `manion_remember` 쿠키로 선택 기억, 쿠키 없는 기존 로그인은 유지). CRM 운영 배포 `dpl_6sb9dgN5N5uFQ4kSLqt3tFHpUjXG` (롤백: `dpl_CYfS8wj2CxuFEwaNZipD37pP7mHw` 승격).
- 2026-10-23: master `9d7243a` = 자동로그인 옆 "공용 PC" 안내 문구 삭제(사용자 지시). CRM 운영 배포 `dpl_DJknC8YnzwdPEVZJ8UFfUXTZUazM` (롤백: `dpl_6sb9dgN5N5uFQ4kSLqt3tFHpUjXG` 승격).
- 2026-10-23: Vercel production `NEXT_PUBLIC_TOSS_CLIENT_KEY`/`TOSS_SECRET_KEY` → 토스 공개 결제위젯 시험 키(test_gck_docs_/test_gsk_docs_, 결제 기록은 토스 문서용 상점). 이전 값(test_ck_/무효 test_sk_)은 원래 동작하지 않아 되돌릴 필요 없음. master `f59685c` = 예약결제 위젯 수정. CRM 운영 배포 `dpl_5oF5tiQkkLTfVNyUj2GTDCU9W1S6` (롤백: `dpl_DJknC8YnzwdPEVZJ8UFfUXTZUazM` 승격). 실제 결제 시작 전 사용자 계약 키(live_gck_/live_gsk_)로 교체.
- 2026-10-23: master `070f8c3` = 시술/메뉴 입력칸 이름표(시술/메뉴 이름·소요시간 (분)·가격 (원))·단위 표시·가격 100원 단위. CRM 운영 배포 `dpl_3GhBhNLCrYtwPXBJSXq2ZdWqW6zB` (롤백: `dpl_5oF5tiQkkLTfVNyUj2GTDCU9W1S6` 승격).
- 2026-10-23: master `47353f8` = 설정 > "구독 설정"(대표만) 안내 화면(이용 상태·요금제·결제 준비 중·고객센터), 결제 기능 없음. CRM 운영 배포 `dpl_8rGopzr3t5hUf4nC8xMoyCtuhFj1` (롤백: `dpl_3GhBhNLCrYtwPXBJSXq2ZdWqW6zB` 승격). ⚠️ 결제 브랜치에 master 병합 시 `crm/src/app/dashboard/billing/page.tsx`·`layout.tsx`의 "구독 설정" 줄은 **결제 브랜치 쪽을 남긴다**(같은 경로에 결제 화면이 있음).
- 2026-10-27: 홈페이지 master `cf15013`(dev fast-forward, 직전 `47353f8`) = manion.kr 홈 화면 아이콘(`icons/` PNG 192·512·maskable·apple-touch-icon + `manifest.webmanifest`, display browser) 6개 페이지 head에 추가. 운영 반영·파일 200 확인. CRM 변경 없음.
- 2026-10-27: 홈페이지 master `c29dbbb` = 휴대폰 설치 안내 문구를 최신 메뉴 이름으로(갤럭시 Chrome ⋮ → [설치 및 바로가기 만들기] → [설치], 아이폰 공유(iOS 26은 ⋯ → 공유) → [홈 화면에 추가]). index·faq 반영 확인. 사용자 갤럭시에서 이 순서로 설치 확인.
- 2026-11-03: 홈페이지 master `611fce0`(dev fast-forward, 직전 `c29dbbb` = 롤백 기준) = 상단 로그인·회원가입·3개월 무료체험 버튼 테두리 통일(1.5px·모서리 10px·같은 높이, 무료체험은 파란 테두리). manion.kr 반영 확인. CRM 변경 없음.
- 2026-11-05: master `96863ac` = DB 깨우기 cron(`crm/src/app/api/cron/keepalive`, `crm/vercel.json` 매일 18:17 UTC = 03:17 KST, businesses head 조회 1회, `Authorization: Bearer CRON_SECRET` 필수). Vercel production env `CRON_SECRET` 새로 추가(sensitive, 값은 아무도 모름 → 바꾸려면 새로 생성). CRM 운영 배포 `dpl_21BGSn5DwXPReTsYvrHzCZ9MRNt4` (롤백: `dpl_8rGopzr3t5hUf4nC8xMoyCtuhFj1` 승격). 무인증 호출 401, 프로젝트 cron 등록 확인. 배포 스크립트는 `GIT_SHA=$(git rev-parse origin/master)` 환경변수가 있어야 함. ⚠️ 결제 브랜치에 master 병합 시 `crm/vercel.json`은 **두 cron(keepalive + billing)을 모두** 남긴다(같은 CRON_SECRET 사용).
  - 2026-11-05 확인: 서울(운영) ACTIVE_HEALTHY, 뭄바이 INACTIVE(일시정지, 무료는 약 90일 지나면 대시보드 복구 불가 → 테스트로 쓸 때 사용자가 Restore).
- 2026-11-25 장애: 운영 DB(서울) 무료 플랜 일시정지(INACTIVE)로 CRM 사용 불가 → Management API `POST /v1/projects/{ref}/restore`로 복구(데이터 그대로). 원인 = keepalive cron이 production **deployment URL**(*.vercel.app)로 호출되는데 Vercel 로그인 보호(ssoProtection `all_except_custom_domains`)가 302로 돌려보내 실행 안 됨(Vercel은 cron 리다이렉트를 따라가지 않고 로그도 안 남김).
- 2026-12-07: beauty-site-crm Vercel `ssoProtection` → `{deploymentType: "preview"}`(미리보기만 보호, 사용자 승인). 운영 deployment URL keepalive 무인증 401 확인(= 이제 핸들러까지 도달). 롤백: `all_except_custom_domains`.
- 2026-12-07: master `b0271a3` = 매출통계(/dashboard/sales/stats: 월·요일·시간·연령별 매출·건수, KST) + 이탈 고객 분석(/dashboard/customers/churn: 기준 2/3/6개월, 연령대별) + 고객 출생연도. 운영 DB에 migration **021** `customers.birth_year smallint`(1900~2100, 선택) 적용 + `_crm_migrations` 기록(사용자 지시로 테스트 DB 검증 생략, 로컬 PGlite 검증). 012~020은 결제 브랜치 번호라 건너뜀(서로 순서 무관). CRM 운영 배포 `dpl_5qsdDdLTkw3EKdTkg7FYHbyH2vt3` (롤백: `dpl_21BGSn5DwXPReTsYvrHzCZ9MRNt4` 승격, 칸은 남겨도 무해). 계산 `lib/sales-stats.ts`, 테스트 `tests/local/sales-stats.test.mjs`(node --test). cron 등록도 새 배포로 이동 확인.
- 2026-12-07: master `91697a4` = 지출관리(/dashboard/sales/expenses: 제품비·마케팅·월세관리비·세금·기타, 카드/현금/계좌이체, 매출 대비 비중·6개월 추이) + 고객 동네(customers.area) 동네별 매출(매출통계) + 매장 업종(businesses.industry, 기본 설정) + 매니온 소식지(매장 /dashboard/news, 운영자 /admin/news: 업종·지역·예약 게시, 읽음 표시) + 영상 자료실(매장 /dashboard/videos, 운영자 /admin/videos: 관리·마케팅 영상 = 유료 이용권, 기기·제품 영상 = 구매 인증 승인 후, 무료 영상 가능, 업종별 노출). 운영 DB migration **022~025** 적용 + `_crm_migrations` 기록(로컬 PGlite 검증). `videos.video_url`은 authenticated SELECT 불가 → `video_play_url()`(security definer)이 권한 있는 매장에만 주소 반환. 유료 이용권은 운영자가 /admin/businesses/[id] "유료 영상 이용권"에서 수동 부여(결제 연동 전). CRM 운영 배포 `dpl_GWbYeoZwxSy9gXA5DHk8HEAs9E2b` (롤백: `dpl_5qsdDdLTkw3EKdTkg7FYHbyH2vt3` 승격, 새 테이블·칸은 남겨도 무해). cron이 새 배포로 이동 확인. ⚠️ 결제 브랜치는 012~020, master는 021~025 — 결제 브랜치 다음 migration은 **026부터**.
- 2026-12-07: 홈페이지 master `5506f5b`(dev = master 기준 재생성 후 1커밋, 직전 `91697a4`) = 고객지원 페이지 전화 버튼 문구 "전화 문의 010-9054-1909". manion.kr 반영 확인.
- 2026-12-07: master `d29c1e3` = 기본 설정 업종 "기타" 선택 시 직접 입력칸(`businesses.industry_other`, 30자, 다른 업종이면 비움, 표시 "기타 (○○)") + 왼쪽 메뉴 그룹(예약관리·고객관리·매출관리·마케팅·설정) 오른쪽 ▼ 버튼으로 하위 메뉴 접기/펼치기(브라우저 localStorage `manion_nav_collapsed`에 기억, 기본 펼침). 운영 DB migration **026** 적용 + 기록. CRM 운영 배포 `dpl_DpRhGhmXDWJk1VE6XBqfpb4rEA6B` (롤백: `dpl_GWbYeoZwxSy9gXA5DHk8HEAs9E2b` 승격). cron 이동 확인. 결제 브랜치 다음 migration은 **027부터**.
- 네이버 예약 연동: 매니온(회사)이 네이버 예약 연동 파트너 제휴를 먼저 맺어야 함(회사가 1번) + 각 매장 대표님은 본인 스마트플레이스/네이버 예약 계정으로 매니온 연동에 동의(매장별). 제휴 조건·API는 네이버에 문의 필요 → 사용자 준비물. 영상 호스팅은 Vimeo 비공개+도메인 제한(app.manion.kr) 권장(유튜브 일부공개는 공유되면 누구나 시청).
- 2026-12-08: 홈페이지 master `f7e7665`(dev fast-forward, 직전 `d29c1e3`) = 요금안내를 새 요금으로(기본 9,900 + 통계 옵션 4,000 + 유료영상 옵션 8,000, 연간 삭제, 합계 예시), 기능소개에 매출통계·이탈 분석/지출관리/매니온 소식/영상 자료실 섹션(옵션 표시), 메인 타일 4개 추가, FAQ 요금·영상 질문. manion.kr 반영 확인. ⚠️ 운영 CRM은 아직 통계가 모든 매장에 열려 있음(잠금은 결제 브랜치 027과 함께 적용).
- 2026-12-08: 홈페이지 master `7c9ab6d`(dev fast-forward, 직전 `f7e7665`) = 기본 매출관리(매출 등록·현황·내역·결제방법별/담당자별/메뉴별 매출과 건수)는 기본 이용료 포함임을 명시(요금 카드·기능소개 "기본 포함" 표시·지출관리 문구·FAQ). 사용자 지시: 기본 매출 보기는 옵션으로 묶지 않는다(CRM `/dashboard/sales`·new·history·methods는 잠금 없음, 잠금은 매출통계·이탈 분석·지출관리만). 결제 브랜치 `7587db0` 잠금 화면에 "기본 매출은 계속 사용" 안내 + 매출 현황 링크.
- 사용자 진행 예정(2026-12-07): 원장님 영상 제공 계약, Supabase Pro·Vercel Pro 전환(곧).
- 2026-12-08: 정책 페이지(결제 브랜치) 새 요금 반영 = 월간만(기본 9,900 + 통계 4,000 + 유료영상 8,000), 연간·연간 환불 조항 삭제, 카드·계좌 자동결제/직접 결제, 상호 (주)넥스트정보기술 기입, privacy: Supabase·Vercel 처리 지역 대한민국(서울), Resend 위탁·국외 이전(일본 도쿄) 추가, 업종·계좌(가린 번호)·구매 인증·고객 출생연도/동네 항목 추가. 남은 빈칸 = 시행일·대표자명·사업자등록번호·통신판매업 번호·주소·이메일·보호책임자·체험 기록 보관기간(사용자 준비물).
- 홈페이지 정책 페이지(terms/privacy/refund.html)는 이 브랜치에만 있음. "확인 필요" 칸(사업자 정보·보호책임자·시행일·보관기간)을 채우고 사용자 승인 후 master에 반영.

## 장애 기록
- 2026-10-22 발견 → 2026-10-23 수정·배포: **시간대 버그.** Vercel 서버 TZ=UTC라 서버 액션 `new Date(`${date}T${time}:00`)`가 입력 시각을 UTC로 저장(10:00 입력 → KST 19:00). 서버 컴포넌트(대시보드·일정)는 UTC로 표시(10:00), 클라이언트(예약관리 목록·수정폼)는 KST로 표시(19:00) → 화면마다 다르고, 수정 저장 시 +9시간 밀림, 하루 경계(startOfDay)도 UTC 기준. 운영 예약 7건 모두 해당. 수정: `crm/src/instrumentation.ts`에서 서버 TZ=Asia/Seoul 고정 + 예약·매출 저장은 `lib/kst.ts`(+09:00 명시). 로컬 next start로 10:00→01:00Z·KST 자정 경계 확인. 기존 7건은 사용자 테스트 예약이라 보정 안 함(이제 모든 화면에서 19:00으로 보임). 새 Date를 문자열로 만들 땐 kstDateTime 사용.
- 2026-10-20: 운영·테스트 Supabase가 무료 플랜 자동 일시정지(INACTIVE)로 로그인 전부 실패(화면엔 "비밀번호 틀림"으로 표시). 사용자가 대시보드에서 Restore로 복구. (당시 운영 = 뭄바이, 테스트 = 서울. 같은 날 서울 이사로 역할이 바뀜 → 아래 참고.) morelol은 무관. 재발 방지로 운영 Pro 플랜 전환 권장.
- 2026-10-20: 서울 이사 리허설 중 미리보기 로그인 실패. 원인 = 클라우드 env `SUPABASE_TEST_URL` 값 끝에 `/rest/v1/` 경로가 붙어 있어 Auth 호출이 PostgREST로 감(화면엔 "비밀번호 틀림"). Supabase URL은 항상 origin(`new URL(x).origin`)만 쓴다.

## 운영 Supabase 서울 이사 (2026-10-20 전환 완료, 무료 플랜)
- **현재: 운영 = 서울 `manion-crm-prod`(ref `gmnw…`, ap-northeast-2). 뭄바이(ref `evrg…`, ap-south-1)는 이사 직전 운영 데이터 그대로 보존 중(비밀번호 해시 포함 원본 백업 역할) → ⑤ 전까지 쓰기·삭제 금지.**
- 방식: 서울(구 테스트)을 **새 운영**으로, 뭄바이(구 운영)를 1~2주 후 **새 테스트**로 바꿔치기. Pro는 나중에 조직 요금제만 변경.
- 이 웹 환경은 DB 직접 연결(5432 TCP)이 막혀 있다. SQL은 Supabase Management API(api.supabase.com, `/v1/projects/{ref}/database/query`, 뭄바이 읽기 전용 토큰은 `/database/query/read-only`)로 실행. *.supabase.co 접속(Auth/REST)은 2026-10-20 기준 가능. Management API의 로그 조회(analytics)는 결과가 비어 나와 진단에 못 씀.
- 토큰(사용자 등록, 새 세션에서 사용): `SUPABASE_MGMT_TOKEN_MUMBAI` = 뭄바이 전용 읽기 전용, `SUPABASE_MGMT_TOKEN_SEOUL` = 서울 전용 읽기+쓰기. 시작 전에 각 토큰이 해당 프로젝트만 보이는지, 뭄바이 토큰으로 쓰기가 거부되는지 확인. 기존 SUPABASE_PROD_ACCESS_TOKEN은 이름과 달리 테스트(서울)만 보임.
- 진행 기록:
  ① ✅ 서울 비우기 → schema.sql·001~011 적용(뭄바이 `_crm_migrations` 체크섬과 동일), pg_graphql 활성화. 구조 지문(컬럼·제약·인덱스·정책·트리거·권한·함수 본문) 대조 일치(뭄바이 함수는 CRLF만 다름). 뭄바이 `community_*`·`rank_history`(다른 앱, 0행)는 옮기지 않음. Auth: Site URL·redirect 복사. **메일 템플릿은 무료 플랜+기본 메일 발송기라 변경 불가 → 서울은 Supabase 기본 영어 문구**(재설정은 앱이 PKCE `?code=` 방식도 처리, 단 같은 브라우저에서 열어야 함). 문구 복원은 Pro 또는 커스텀 SMTP 필요.
  ② ✅ auth.users/identities + CRM 26개 테이블 복사(한 트랜잭션, `session_replication_role = replica`로 트리거 끔, audit_logs.seq 시퀀스 맞춤). JSON 컬럼은 SQL NULL과 JSON null을 구분해 복사해야 함(platform_settings.value). 행 수·체크섬 전부 일치. 미리보기에서 사용자 로그인 확인.
  ③ ✅ 최종 복사·대조 → Vercel production env 3개 서울 값 + 리전 icn1 → master API 배포. 기존 백업 도구는 BACKUP_ENCRYPTION_KEY 불량(33바이트)으로 못 씀 → 보존된 뭄바이를 백업으로 삼음.
  ④ 진행 중: 서울 이름 `manion-crm-prod` 변경 완료, 이 문서 갱신 완료, 클라우드 env 이름표 교체 완료(2026-10-20 확인). 남은 것(사용자): 뭄바이 이름(현재 `shinseongmin1-sketch's Project`) → `manion-crm-test`(뭄바이 토큰은 읽기 전용이라 대시보드에서).
  - 뭄바이 데이터는 사용자가 만든 테스트 데이터라고 함. 그래도 서울 운영의 유일한 백업이므로 자체 백업 확보 전까지 쓰기·삭제 금지.
  ⑤ 1~2주 후(승인): 뭄바이의 실제 고객 데이터 삭제 → 테스트로 사용(001~020 적용해 정기결제 검증용). Vercel Preview env(현재 서울=운영을 가리킴)를 뭄바이로 변경. 개인정보처리방침 저장 국가 → 대한민국
- 2026-10-21 운영 Auth 설정 확인(읽기): mailer_autoconfirm=true(가입 시 메일 인증 없음). (2026-10-30 Resend 커스텀 SMTP 연결·한국어 문구로 해결, 아래 오픈 체크리스트 2번.) 유료 전환 권장: Supabase Pro(자동정지·백업), Vercel Pro(Hobby는 상업적 이용 불가).
- 무료 운영 보완: 하루 1회 DB 깨우기(Vercel cron) 제안, 이사 시 자체 암호화 백업 필수(무료는 자동 백업 없음). 정기결제 시작 전 Pro 재검토.
- 정기결제 migration 012~020은 이제 새 운영(서울)에 적용한다. 단 테스트 DB(⑤ 이후 뭄바이)에서 먼저 검증.
- 토스 예약결제 `ready` 멈춤 **원인 확인(2026-10-23)**: 예약결제는 결제위젯(payment-widget-sdk)인데 키가 API 개별 연동 키(`test_ck_`) → 토스 401, 결제창 미렌더 → "결제 UI가 아직 렌더링되지 않았습니다"(공개 키로 재현). 또한 저장된 `TOSS_SECRET_KEY`(test_sk_)는 토스가 UNAUTHORIZED_KEY로 거부. 2026-10-23 수정·배포 완료(위 배포 기록). 사용자 결제 확인 대기. `businesses.toss_client_key`는 6곳 모두 비어 있음.

## 정기결제 (브랜치 `billing/subscription-v1`, 운영 미적용)
- master 미병합, 운영 DB에 migration 012~020 미적용.
- 운영 적용 전 필요: 토스 빌링 계약·실키, Vercel env 6개(NEXT_PUBLIC_TOSS_BILLING_CLIENT_KEY, TOSS_BILLING_SECRET_KEY = 자동결제 API 개별 연동 키 / NEXT_PUBLIC_TOSS_SUB_WIDGET_CLIENT_KEY, TOSS_SUB_WIDGET_SECRET_KEY = 구독 직접 결제용 결제위젯 연동 키(gck/gsk) / BILLING_KEY_ENCRYPTION_KEY, CRON_SECRET), 개인정보처리방침·약관·환불정책 확정.
- ⚠️ 결제 브랜치를 운영 배포하면 `lib/payment-env.ts`가 Production에서 test_ 키를 거부 → 현재 운영 예약결제(토스 공개 test_gck_docs_ 키)가 멈춘다. 배포 전 예약결제를 실키로 바꾸거나(또는 매장결제 정리) 함께 결정.
- 주의: Production에서 `test_` 토스 키를 거부하도록 바뀜 → 예약결제 키가 테스트 키인 상태로 배포하면 예약결제 중단.
- 적용 순서: 당일 운영 백업 → 012~020 연속 적용 → 즉시 새 코드 배포.
- **2026-12-08 결제 브랜치 구현 완료(운영 미적용):** master 병합(`6f2c0ff`, 백업 표 목록에 022~025 표 추가) + `f60241d` migration **027_billing_addons**: `subscriptions.addon_stats/addon_videos/stats_until`, 결제 행 금액은 BEFORE INSERT 트리거가 구독 옵션으로 정함 + CHECK(월간만, 9,900+4,000+8,000 조합), 결제 성공 시 AFTER UPDATE 트리거가 `stats_until`/`business_video_access.expires_at`을 이용기간 끝까지 부여(운영자 무기한은 유지), `billing_set_addons`(대표, 진행 중 결제 있으면 거부), `business_has_stats`(체험 중 무료), `admin_set_stats_until`/`admin_get_stats_until`. 화면: 구독 설정 "요금 옵션"(`addons-form.tsx`), 금액 표시 옵션 포함, 연간 제거, 매출통계·이탈 분석·지출관리 잠금 화면(`components/stats-option-lock.tsx`), 관리자 사업장 상세 "통계 옵션" 기간 부여. 테스트 `tests/local/billing-addons.test.mjs`(전체 88개 통과). 운영 적용 시 migration 순서 012~020 → 027(master의 021~026은 이미 운영).
- **새 요금(2026-12-07 사용자 결정, 부가세 포함):** 기본 월 9,900원(공급 9,000 + VAT 900) + 옵션 ① 통계 월 4,000원(3,636 + 364) ② 유료영상 월 8,000원(7,273 + 727), 전부 선택 시 21,900원. 현재 012의 10,000원/연 110,000원 고정 금액·홈페이지 pricing.html(10,000/110,000)은 이 요금으로 바꿔야 함. 아직 사용자 미확정(Claude 임시 기본값, 바꾸라면 바꿈): 연간 요금제 없앰(월간만) / 통계 옵션 = 매출통계·이탈 고객 분석·지출관리(매출현황 등 기존 화면은 기본) / 3개월 무료체험 중 통계는 무료·유료영상은 별도 결제. 유료영상 옵션 결제 = 현재 운영자가 수동으로 주는 `business_video_access`를 결제로 자동 부여하도록 연결.
- 결제 실패 정책: 유예 없음, 실패 즉시 차단, 재결제일부터 새 이용기간.
- 구독 결제 방법 2가지(2026-10-23 사용자 결정): ① 자동결제(카드·계좌, 빌링) ② 직접 결제 = 토스 결제위젯 1회 결제(카드·퀵계좌이체·토스페이·카카오페이·네이버페이·페이코 등). migration 020: kind `widget`, `billing_start_widget`(대표, 자동결제 켜진 구독은 거부, 남은 기간 31일 넘으면 too_early, 남은 기간 끝에 이어서 연장), `billing_record_widget_result`(service_role, 성공 시 active + 자동결제 동의 비움), `expire_ended_prepaid` → expired(period_ended), resume 함수는 직접 결제 중 구독에도 "자동결제 켜기". 승인 콜백 `/dashboard/billing/widget/success`, 서버 도우미 `lib/billing/widget.ts`, 화면 `widget-pay-form.tsx`, 테스트 `tests/local/billing-widget.test.mjs`. 결제위젯 설정에서 가상계좌는 끄는 것을 권장(입금 대기는 cron 조회로만 확정).
- 매장결제(손님 → 매장, 현재 운영 예약결제 위젯): 2026-10-23 사용자 지시로 **나중에**. 현재 운영 예약결제 화면에 간편결제가 모두 보이는 상태 그대로 둠.
- 구독 설정(2026-10-23): CRM 설정 메뉴 "구독 설정"(대표만, /dashboard/billing). 구독 연장 = 해지 취소(migration 019 `billing_resume_auto_renewal(p_consent_version)`: 이용기간 남은 canceled → active, 체험 중 해지였으면 trial로, 지금 결제 없음·원래 결제일에 자동결제, 동의 재기록). 기간 끝난 expired는 연장 불가 → 직접 결제. 테스트 `tests/local/billing-resume.test.mjs`.
- 결제수단(2026-10-23 확인): 예약결제 = 토스 결제위젯(`payment-widget-sdk`) → 토스 상점관리자에서 켠 간편결제(토스페이·네이버페이·카카오페이·삼성페이·애플페이·페이코 등)가 코드 수정 없이 표시. 간편결제별 계약·심사 필요(네이버페이 약 15일). 정기결제 = 결제수단 선택 [신용·체크카드 `CARD`] / [계좌 자동이체 `TRANSFER`(퀵계좌이체)] (2026-10-23, migration 018: `subscription_payment_methods.method/bank_name/account_number_masked`, `billing_attach_method` 선택 인자 p_method 등, 응답 해석 `lib/billing/issued.ts`, 테스트 `tests/local/billing-transfer-method.test.mjs`). 토스 공식: 자동결제 간편결제는 **네이버페이·토스페이만(별도 심사)**, 카카오페이·삼성페이·애플페이 불가. 네이버페이·토스페이는 심사 후 토스가 안내하는 연동 방식으로 추가 예정. 계좌 자동이체도 토스 빌링 계약에 포함돼야 함(아니면 NOT_SUPPORTED_METHOD).

## 검증 도구 (`crm/`)
- `npm run test:local` (PGlite + 가짜 토스, DB 접속 불필요)
- `npx tsc --noEmit`, `npm run lint`, `npm run build:test`
- `db:verify`, `test:e2e:*`, `db:migrate:prod` 등은 `.env.test`/운영 토큰이 필요해 사용자 PC에서만 실행.

## 작업 환경 (2026-10-20부터 웹 전용)
- 사용자는 claude.ai/code 웹 세션만 쓴다. "PC에서 하세요"라고 넘기지 말고 웹에서 해결 방법을 먼저 찾는다.
- 클라우드 환경 변수(값 출력 금지):
  - 운영: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY (이름에 TEST 없는 것 = 운영 DB = 서울)
  - 테스트: SUPABASE_TEST_URL, SUPABASE_TEST_ANON_KEY, SUPABASE_TEST_SERVICE_ROLE_KEY, SUPABASE_TEST_ACCESS_TOKEN (= 뭄바이)
  - ✅ 2026-10-20 이름표 교체 확인: 운영 이름 URL·ANON·SERVICE_ROLE = `gmnw…`(서울), TEST 이름 = `evrg…`(뭄바이). 새 세션에서도 ref 앞 4글자만 비교해 재확인. 단 뭄바이는 ⑤ 전까지 운영 백업이므로 `db:reset:test`·`test:e2e`·`db:migrate:test` 등 테스트 DB를 쓰는 명령은 여전히 금지.
  - SUPABASE_TEST_ACCESS_TOKEN은 2026-10-20 기준 "Invalid access token"(만료/불량). 뭄바이 조회는 SUPABASE_MGMT_TOKEN_MUMBAI 사용.
  - Supabase 관리 토큰: SUPABASE_MGMT_TOKEN_SEOUL(서울=운영, 읽기+쓰기), SUPABASE_MGMT_TOKEN_MUMBAI(뭄바이, 읽기 전용)
  - 기타: NEXT_PUBLIC_TOSS_CLIENT_KEY / TOSS_SECRET_KEY (test_ 키), BACKUP_ENCRYPTION_KEY (2026-10-21 정상 32바이트 확인), BUSINESS_NUMBER_PEPPER, VERCEL_TOKEN / VERCEL_ORG_ID / VERCEL_PROJECT_ID (CRM 프로젝트)
  - 없음: 정기결제 env 4개. SUPABASE_PROD_ACCESS_TOKEN은 서울(현 운영)만 보이는 토큰이라 이름이 맞게 됨(있다면 운영 migration에 사용 가능, 사용 전 대상 ref 확인)
- crm/.env.local, crm/.env.test 파일은 없다. 필요하면 위 환경 변수로 세션 안에서만 만들고 절대 커밋하지 않는다.
- 현재 VERCEL_TOKEN은 Vercel CLI에서 실패한다(User not found / Could not retrieve Project Settings). API는 정상 → CRM 배포는 `git archive origin/master crm | tar -x -C <dir>` 후 `node crm/scripts/vercel-api-deploy.mjs <dir>/crm` (production 배포, READY까지 대기). 배포 전 운영 배포 ID 기록. 네트워크는 Full.
- 키를 쓰는 명령이 권한 검사에 막히면, 사용자에게 모드 선택에서 승인 방식 모드로 바꾸라고 안내한다.
- crm/package-lock.json은 웹 VM의 npm ci와 안 맞는다(PC와 기존 Vercel 배포는 정상). 검증은 npm install --no-package-lock 으로 하고, lockfile은 사용자 지시 전에 수정하지 않는다.

## 실제 오픈 전 필수 단계 (2026-10-21 사용자 지시)
- 사용자가 "○월 ○일 오픈" 같이 날짜를 정하면, 아래를 **급한 순서로 번호 매겨 "꼭 해야 한다"고 먼저 알린다.** 그 전에도 오픈·실사용·손님 가입 이야기가 나오면 상기시킨다.
  0. 개인정보처리방침 공개(개인정보보호법 공개 의무. 운영 홈페이지 하단 링크가 현재 `#`) + 유료 판매 전 사업자 정보 표시(전자상거래법). 빈칸 정보는 사용자 준비 필요.
  1. Supabase Pro 전환(자동 정지 방지·매일 백업). 업그레이드 자체는 코드 수정 불필요. 같은 조직에 뭄바이 프로젝트가 있으면 추가 컴퓨트 비용(~$10/월) 확인, Spend Cap 유지.
  2. ✅ 2026-10-30 완료: 메일 발송 Resend 연결(사용자가 Supabase 대시보드에 SMTP 직접 입력: smtp.resend.com:465, user resend, 보내는 주소 `noreply@send.manion.kr`, 이름 매니온, 한도 30통/시간). 가비아 DNS에 send.manion.kr용 DKIM TXT·CNAME 2·_dmarc TXT 추가(Resend Verified, Tokyo). 메일 문구 한국어로 변경(Management API, 비밀번호 재설정·이메일 확인/변경·로그인 링크·초대·인증 코드·비밀번호/이메일 변경 알림, 링크 변수 그대로). 이전 영어 문구는 세션 작업공간에만 백업. 시험 메일 수신 확인(사용자). 단 Claude 쪽 브라우저에서 요청한 메일을 사용자 브라우저에서 열어 PKCE 링크 실패("만료되었거나 이미 사용") → 비밀번호 재설정 템플릿 링크를 `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password`(앱의 verifyOtp 경로, 다른 기기에서도 동작, 유효 1시간)로 변경. ✅ 2026-10-30 사용자 재시험 성공(메일 수신 → 재설정 화면 → 변경).
  3. Vercel Pro 전환(Hobby는 상업적 이용 불가) — 유료 손님 받기 전.
  4. 토스 예약결제 `ready` 멈춤 원인 점검(키 종류·설정) — 예약결제를 쓸 거면.
  5. 정기결제 시작 시: 위 "정기결제 운영 적용 준비"의 준비물(토스 빌링·정책 빈칸) 전부.
  6. 권장: 오류 알림(Sentry 등), 코드서명 인증서(설치 경고 줄이기, 연 30~60만 원, (주)넥스트정보기술 명의).
- 다음 데스크톱 버전(v1.0.4) 때 같이 넣기: package.json `author`(또는 companyName)를 "(주)넥스트정보기술"로 → Windows 앱 목록 게시자 표시(무료). 설치 경고 창의 게시자는 코드서명 인증서로만 가능.

## 다음 단계 추천 방식
- **(2026-12-07 사용자 지시) 추천 단계를 묻지 말고, Claude가 혼자 할 수 있는 것은 끝까지 만들고 운영 배포까지 한다**(CRM·운영 DB 추가형 migration·홈페이지 포함, 테스트 DB(뭄바이) 검증 생략 가능 — 로컬 PGlite·빌드·테스트로 검증). 사용자 준비물(계약·키·사업자 정보·외부 승인)이 필요한 것만 마지막에 모아서 알린다. 데이터 삭제·되돌릴 수 없는 작업·비용 발생·결제 브랜치 운영 적용은 여전히 먼저 묻는다.
- 사용자는 비개발자다. 매 작업이 끝나면 "다음 추천 단계"를 1개 제안한다. 왜 필요한지, 사용자가 할 일(있다면)을 쉬운 한국어로 짧게 쓴다.
- 운영에 영향이 있는 작업(운영 DB, 배포, master push, Vercel/Supabase 설정)은 실행 전에 무엇이 바뀌는지 알리고 "진행할까요?"로 승인을 받는다. 그 외(코드 수정, 테스트, 작업 브랜치 커밋·push)는 요청받으면 바로 한다.
- 추천 우선순위:
  1. (완료) 2026-10-23 사용자 확인: 데스크톱 v1.0.3(제목줄·매니온 아이콘·로그인 유지), 시간대 수정(10:00 등록 → 예약관리·대시보드·일정 모두 10:00), 자동로그인(체크 안 하면 창 닫을 때 로그아웃) 모두 정상. 아이폰 홈 화면 앱 설치도 정상.
  2. 저장소 비공개 전환 검토 (데스크톱 앱 EXE가 GitHub Release에 있어서, 다운로드 링크 영향부터 확인)
  3. 정기결제 운영 적용 준비 — **2026-10-21 사용자 지시로 보류.** 지금은 홈페이지·CRM 수정을 먼저 한다. 사용자가 정기결제·유료화·실결제·정책 페이지 공개 이야기를 꺼내거나, 이 일이 필요한 작업(정기결제 배포, 정책 페이지 master 반영, 결제 관련 수정)을 할 때 **반드시 먼저 아래 준비물을 한 번 상기시킨다.**
     - 토스 빌링 계약·실키 (계약 명의 = 약관 운영 회사와 같아야 함)
     - 약관·개인정보처리방침·환불정책 빈칸: 운영 회사 = (주)넥스트정보기술(사용자 확인). 남은 것: 대표자명(사업자등록증의 대표이사), 사업자등록번호, 통신판매업 신고번호(미신고면 신고 필요), 사업장 주소, 문의 이메일, 개인정보 보호책임자 성명·직책(사용자 본인 가능), 시행일, 무료체험 기록 보관기간(예시 3년)
     - ✅ (2026-12-08 완료) privacy.html 저장 위치·서버 처리 지역 → 대한민국(서울)
     - ✅ (2026-12-08 완료) privacy.html 국외 이전 항목에 **Resend Inc.(미국, 발송 서버 일본 도쿄) / 이메일 주소 / 비밀번호 재설정 등 인증·안내 메일 발송 / 위탁 계약 종료 또는 회원 탈퇴 시까지** 추가. Resend 무료 한도 하루 100통·월 3,000통(초과 시 유료 전환만 하면 됨).
     - 이후 순서: 테스트 DB 재검증 → 당일 운영 백업 → 012~020 적용 → 배포
  - 운영 백업: 2026-10-21 04:58 UTC 운영(서울) 백업 완료(CRM 테이블 + auth 비밀번호 해시 별도 파일, 암호화, 복호화 대조 일치), 파일은 사용자에게 전달(저장소엔 없음). BACKUP_ENCRYPTION_KEY는 현재 정상 32바이트.
  4. 미착수 제안: 체험 남용 방지(사업자번호 검증·이메일 인증), 홈페이지 다운로드 메뉴, review_required 관리자 화면
- 사용자 준비물이 없어서 막힌 단계는 건너뛰고, 할 수 있는 다음 단계를 추천한다.
- **(2026-12-07 사용자 지시) 사용자가 "다음에 뭐 할까" 류로 물으면 "영상 올릴 곳(호스팅) 정하기"를 꼭 한 번 언급한다** — Vimeo 비공개+도메인 제한 권장, 정해지면 관리자 영상 등록에 그 주소를 쓰면 됨.
