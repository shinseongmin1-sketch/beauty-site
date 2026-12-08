// 통계용 가로 막대 (서버 컴포넌트, 그래프 라이브러리 없이 CSS 로 그림)
export function StatBars({
  title,
  rows,
  note,
  labelWidth = "normal",
}: {
  title: string;
  rows: { label: string; amount: number; count: number }[];
  note?: string;
  labelWidth?: "normal" | "wide";
}) {
  const max = Math.max(0, ...rows.map((r) => r.amount));
  const empty = rows.every((r) => r.count === 0);
  return (
    <div className="rounded-2xl border border-border bg-card">
      <div className="border-b border-border p-4">
        <h2 className="font-semibold text-foreground">{title}</h2>
        {note && <p className="mt-0.5 text-xs text-muted">{note}</p>}
      </div>
      {empty ? (
        <p className="p-6 text-center text-sm text-muted">데이터가 없습니다.</p>
      ) : (
        <ul className="space-y-2.5 p-4">
          {rows.map((r) => (
            <li
              key={r.label}
              className={`grid items-center gap-3 text-sm ${labelWidth === "wide" ? "grid-cols-[8rem_1fr]" : "grid-cols-[4.5rem_1fr]"}`}
            >
              <span className="text-foreground">{r.label}</span>
              <div className="min-w-0">
                <div className="h-2.5 rounded-full bg-background">
                  <div
                    className="h-2.5 rounded-full bg-accent"
                    style={{ width: `${max > 0 ? Math.max(r.amount > 0 ? 2 : 0, (r.amount / max) * 100) : 0}%` }}
                  />
                </div>
                <p className="mt-1 text-xs text-muted">
                  {r.amount.toLocaleString()}원 · {r.count}건
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function StatCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-2 text-[26px] font-bold leading-none text-foreground">{value}</p>
      {sub && <p className="mt-2 text-xs text-muted">{sub}</p>}
    </div>
  );
}
