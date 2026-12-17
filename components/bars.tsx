"use client";

import * as React from "react";
import { formatINR } from "@/lib/format";

const SERIES = ["var(--s1)", "var(--s2)", "var(--s3)", "var(--s4)", "var(--s5)", "var(--s6)"];

/** Colour follows the bucket, not its rank, so removing one never repaints the rest. */
export const BUCKET_COLOR: Record<string, string> = {
  equity: SERIES[0],
  retirement: SERIES[1],
  debt: SERIES[2],
  gold: SERIES[3],
  cash: SERIES[4],
  property: SERIES[5],
};

/** One stacked bar of parts-of-a-whole, with a labelled legend that doubles as the table view. */
export function SplitBar({ parts }: { parts: { key: string; label: string; value: number; pct: number }[] }) {
  const [hover, setHover] = React.useState<string | null>(null);
  return (
    <div>
      <div className="flex h-7 w-full gap-0.5" role="img" aria-label={parts.map((p) => `${p.label} ${Math.round(p.pct)}%`).join(", ")}>
        {parts.map((p, i) => (
          <div
            key={p.key}
            onPointerEnter={() => setHover(p.key)}
            onPointerLeave={() => setHover(null)}
            style={{
              width: `${p.pct}%`,
              background: BUCKET_COLOR[p.key],
              opacity: hover && hover !== p.key ? 0.45 : 1,
              borderRadius: `${i === 0 ? 4 : 0}px ${i === parts.length - 1 ? 4 : 0}px ${i === parts.length - 1 ? 4 : 0}px ${i === 0 ? 4 : 0}px`,
            }}
            title={`${p.label}: ${formatINR(p.value)} (${Math.round(p.pct)}%)`}
          />
        ))}
      </div>
      <ul className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1.5 sm:grid-cols-2">
        {parts.map((p) => (
          <li
            key={p.key}
            className="flex items-center justify-between gap-3 text-sm"
            onPointerEnter={() => setHover(p.key)}
            onPointerLeave={() => setHover(null)}
          >
            <span className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: BUCKET_COLOR[p.key] }} />
              {p.label}
            </span>
            <span className="tnum text-muted">
              {formatINR(p.value)} · {Math.round(p.pct)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Success odds for each candidate retirement age. Tap a bar to choose that age. */
export function LadderChart({
  data,
  selected,
  threshold,
  onSelect,
}: {
  data: { age: number; success: number }[];
  selected: number;
  threshold: number;
  onSelect: (age: number) => void;
}) {
  const [hover, setHover] = React.useState<number | null>(null);
  const h = 180;
  const shown = hover ?? selected;
  const active = data.find((d) => d.age === shown);
  return (
    <div>
      <p className="tnum mb-2 text-sm" aria-live="polite">
        {active ? (
          <>
            <span className="font-semibold">Retire at {active.age}:</span> the money lasts in {Math.round(active.success)} of 100 futures
          </>
        ) : (
          " "
        )}
      </p>
      <div className="relative" style={{ height: h }}>
        <div className="absolute inset-x-0 border-t border-dashed" style={{ top: h - (threshold / 100) * h, borderColor: "var(--muted)" }} />
        <div className="absolute inset-0 flex items-end gap-0.5 border-b" style={{ borderColor: "var(--axis)" }}>
          {data.map((d) => (
            <button
              key={d.age}
              onClick={() => onSelect(d.age)}
              onPointerEnter={() => setHover(d.age)}
              onPointerLeave={() => setHover(null)}
              onFocus={() => setHover(d.age)}
              onBlur={() => setHover(null)}
              aria-label={`Retire at ${d.age}: ${Math.round(d.success)}%`}
              aria-pressed={d.age === selected}
              className="flex h-full flex-1 items-end"
            >
              <span
                className="block w-full rounded-t"
                style={{
                  height: `${Math.max(1.5, d.success)}%`,
                  background: d.age === selected ? "var(--accent-ink)" : "var(--s1)",
                  opacity: d.age === selected || d.age === hover ? 1 : 0.55,
                }}
              />
            </button>
          ))}
        </div>
      </div>
      <div className="mt-1 flex gap-0.5" aria-hidden>
        {data.map((d, i) => (
          <span key={d.age} className={`tnum flex-1 text-center text-[11px] ${d.age === selected ? "font-semibold text-ink" : "text-muted"}`}>
            {d.age === selected || i % 2 === 0 ? d.age : ""}
          </span>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">Dashed line: {threshold}%, the mark we call safe.</p>
    </div>
  );
}
