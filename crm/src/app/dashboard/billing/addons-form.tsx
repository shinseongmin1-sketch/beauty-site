"use client";

import { useState } from "react";
import { ADDONS, BILLING_PLANS, formatWon, monthlyPrice, type Addons } from "@/lib/billing/plans";
import { saveAddons } from "./actions";

/** 요금 옵션 선택 (통계·유료영상). 체크하는 대로 월 금액을 미리 보여주고, 저장은 서버(DB)가 한다. */
export function AddonsForm({ initial }: { initial: Addons }) {
  const [a, setA] = useState<Addons>(initial);
  const [pending, setPending] = useState(false);
  const changed = a.stats !== initial.stats || a.videos !== initial.videos;
  const total = monthlyPrice(a).amount;
  return (
    <form action={saveAddons} onSubmit={() => setPending(true)} className="space-y-3" data-addons-form>
      <div className="flex items-center justify-between rounded-xl border border-border bg-background px-4 py-3 text-sm">
        <span className="font-semibold text-foreground">기본 이용료 (예약·일정·고객·매출 등록·현황·상담·직원 관리)</span>
        <span className="font-semibold text-foreground">{formatWon(BILLING_PLANS.monthly.amount)}</span>
      </div>
      {(Object.keys(ADDONS) as (keyof Addons)[]).map((k) => (
        <label
          key={k}
          className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${a[k] ? "border-accent bg-accent-soft" : "border-border bg-card"}`}
        >
          <span className="flex items-start gap-2">
            <input
              type="checkbox"
              name={`addon_${k}`}
              checked={a[k]}
              onChange={(e) => setA({ ...a, [k]: e.target.checked })}
              className="mt-0.5"
            />
            <span>
              <span className="block font-semibold text-foreground">{ADDONS[k].label}</span>
              <span className="block text-xs text-muted">{ADDONS[k].desc}</span>
            </span>
          </span>
          <span className="shrink-0 font-semibold text-foreground">+{formatWon(ADDONS[k].amount)}</span>
        </label>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm">
          월 합계 <b className="text-lg text-foreground">{formatWon(total)}</b> <span className="text-xs text-muted">VAT 포함</span>
        </p>
        <button
          type="submit"
          disabled={!changed || pending}
          className="rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-50"
        >
          {pending ? "저장 중…" : "옵션 저장"}
        </button>
      </div>
    </form>
  );
}
