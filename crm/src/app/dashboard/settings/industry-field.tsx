"use client";

import { useState } from "react";
import { INDUSTRIES } from "@/lib/content";

// 업종 선택. "기타"를 고르면 어떤 업종인지 직접 적는 칸이 나타난다.
export function IndustryField({ industry, industryOther }: { industry: string | null; industryOther: string | null }) {
  const [value, setValue] = useState(industry ?? "");
  return (
    <div className="space-y-2">
      <select
        name="industry"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="w-full rounded-lg border border-border px-3 py-2"
      >
        <option value="">선택해주세요</option>
        {INDUSTRIES.map((i) => (
          <option key={i.key} value={i.key}>
            {i.label}
          </option>
        ))}
      </select>
      {value === "etc" && (
        <input
          name="industry_other"
          required
          maxLength={30}
          defaultValue={industryOther ?? ""}
          placeholder="어떤 업종인지 적어주세요 (예: 왁싱샵, 두피케어)"
          className="w-full rounded-lg border border-border px-3 py-2"
        />
      )}
    </div>
  );
}
