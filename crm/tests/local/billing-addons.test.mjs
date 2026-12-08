// 새 요금 옵션 (027: 기본 9,900 + 통계 4,000 + 유료영상 8,000) — 로컬 전용. PGlite 에 schema + 전체 마이그레이션. 토스는 호출하지 않는다.
//   node --test tests/local/
import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (p) => fs.readFileSync(path.join(root, "supabase", p), "utf8");
const CONSENT = "draft-2026-09-30";

const db = new PGlite();
await db.exec(read("tests/_supabase_stub.sql"));
await db.exec(read("schema.sql").replace(/create extension[^;]*;/gi, ""));
for (const f of fs.readdirSync(path.join(root, "supabase", "migrations")).filter((f) => /^\d+_.*\.sql$/.test(f)).sort()) {
  await db.exec(read(`migrations/${f}`));
}

const one = async (sql, params = []) => (await db.query(sql, params)).rows[0];
const asUser = (uid, sql, params = []) =>
  db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [uid]);
    await tx.query("set local role authenticated");
    return (await tx.query(sql, params)).rows;
  });
const start = async (uid, cycle = "monthly") => (await asUser(uid, "select * from public.billing_start_widget($1)", [cycle]))[0];
const record = (pid, ok, at = null) =>
  one(`select public.billing_record_widget_result($1, $2, $3, $4, $5, $6) as r`,
    [pid, ok, ok ? `pk_${pid}` : null, at, ok ? null : "REJECT", ok ? null : "거절"]);
const sub = (biz) => one("select * from subscriptions where business_id = $1", [biz]);

let seq = 0;
async function owner({ card = false, status = "trial", trialDays = 10 } = {}) {
  const n = ++seq;
  const uid = crypto.randomUUID();
  await db.query("insert into auth.users (id, email) values ($1, $2)", [uid, `ad-${n}@test.local`]);
  const biz = (await one(`select public.create_my_business_as($1::uuid, $2, null, null, '대표', $3) as id`,
    [uid, `옵션매장${n}`, crypto.randomBytes(32).toString("hex")])).id;
  await db.query("update subscriptions set external_customer_id = $2 where business_id = $1", [biz, `mn_ad_${n}`]);
  // 기본: 체험 종료 10일 전 상황 (직접 결제는 남은 기간 31일 이내부터 가능)
  await db.query("update subscriptions set trial_ends_at = now() + make_interval(days => $2) where business_id = $1", [biz, trialDays]);
  if (card) {
    await db.query(`select public.billing_attach_method(p_business => $1, p_customer_key => $2, p_billing_key_enc => 'enc', p_card_company => '국민',
      p_card_number_masked => '5585****', p_card_type => '신용', p_billing_cycle => 'monthly', p_consent_version => $3)`, [biz, `mn_ad_${n}`, CONSENT]);
  }
  if (status === "expired") await db.query("update subscriptions set status = 'expired', expired_reason = 'trial_expired' where business_id = $1", [biz]);
  return { uid, biz };
}

const setAddons = (uid, s, v) => asUser(uid, "select public.billing_set_addons($1, $2)", [s, v]);
const hasStats = async (biz) => (await one("select public.business_has_stats($1) as h", [biz])).h;
const videoAccess = (biz) => one("select * from business_video_access where business_id = $1", [biz]);

test("금액: 기본 9,900 / +통계 13,900 / +영상 17,900 / 전부 21,900 (VAT 포함, 공급가+VAT 합 일치)", async () => {
  for (const [s, v, amt] of [[false, false, 9900], [true, false, 13900], [false, true, 17900], [true, true, 21900]]) {
    const o = await owner({ status: "expired" });
    await setAddons(o.uid, s, v);
    const p = await start(o.uid);
    assert.equal(p.amount, amt);
    const row = await one("select * from subscription_payments where id = $1", [p.payment_id]);
    assert.equal(row.supply_amount + row.vat_amount, amt);
    assert.equal(row.addon_stats, s);
    assert.equal(row.addon_videos, v);
  }
});

test("금액은 DB 가 정한다: 다른 금액으로 결제를 넣으면 옵션 기준 금액으로 바뀌고, CHECK 가 어긋난 금액을 막는다", async () => {
  const o = await owner({ status: "expired" });
  const sid = (await sub(o.biz)).id;
  const r = await one(`insert into subscription_payments (business_id, subscription_id, kind, billing_cycle, amount, supply_amount, vat_amount, order_id)
    values ($1, $2, 'manual', 'monthly', 100, 91, 9, 'x_' || gen_random_uuid()) returning amount`, [o.biz, sid]);
  assert.equal(r.amount, 9900);
  await assert.rejects(db.query("update subscription_payments set amount = 100 where subscription_id = $1", [sid]));
});

test("체험 중에는 통계 무료, 체험이 끝나면 잠김, 통계 옵션 결제하면 이용기간 끝까지 열림", async () => {
  const o = await owner();
  assert.equal(await hasStats(o.biz), true);
  await db.query("update subscriptions set status = 'expired', expired_reason = 'trial_expired' where business_id = $1", [o.biz]);
  assert.equal(await hasStats(o.biz), false);
  await record((await start(o.uid)).payment_id, true); // 옵션 없이 결제
  assert.equal(await hasStats(o.biz), false);
  await setAddons(o.uid, true, false);
  await db.query("update subscriptions set current_period_end = now() + interval '5 days' where business_id = $1", [o.biz]);
  await record((await start(o.uid)).payment_id, true);
  assert.equal(await hasStats(o.biz), true);
  const s = await sub(o.biz);
  assert.equal(s.stats_until.getTime(), s.current_period_end.getTime());
});

test("유료영상 옵션 결제 → 영상 이용권이 이용기간 끝까지, 운영자가 준 무기한 이용권은 그대로", async () => {
  const o = await owner({ status: "expired" });
  await setAddons(o.uid, false, true);
  await record((await start(o.uid)).payment_id, true);
  const a = await videoAccess(o.biz);
  assert.equal(a.expires_at.getTime(), (await sub(o.biz)).current_period_end.getTime());

  const o2 = await owner({ status: "expired" });
  await db.query("insert into business_video_access (business_id, expires_at, note) values ($1, null, '운영자 무기한')", [o2.biz]);
  await setAddons(o2.uid, false, true);
  await record((await start(o2.uid)).payment_id, true);
  assert.equal((await videoAccess(o2.biz)).expires_at, null);
});

test("옵션 선택은 대표만, 진행 중 결제가 있으면 못 바꿈, 매니저는 거절", async () => {
  const o = await owner({ status: "expired" });
  await start(o.uid);
  await assert.rejects(setAddons(o.uid, true, true), /payment_in_progress/);
  const m = crypto.randomUUID();
  await db.query("insert into auth.users (id, email) values ($1, $2)", [m, `mgr-${m}@test.local`]);
  await db.query("update profiles set business_id = $2, role = 'manager' where id = $1", [m, o.biz]);
  await assert.rejects(setAddons(m, true, false), /forbidden/);
});

test("통계 기간 직접 부여는 운영자만", async () => {
  const o = await owner({ status: "expired" });
  await assert.rejects(asUser(o.uid, "select public.admin_set_stats_until($1, now() + interval '30 days')", [o.biz]));
});

test("운영자 통계 기간 조회/부여 함수는 매장 사용자가 쓸 수 없다", async () => {
  const o = await owner({ status: "expired" });
  await assert.rejects(asUser(o.uid, "select public.admin_get_stats_until($1)", [o.biz]));
  await assert.rejects(asUser(o.uid, "select public.admin_set_stats_until($1, null)", [o.biz]));
});
