"use client";

import * as React from "react";
import { Band } from "@/lib/engine";
import { formatINR } from "@/lib/format";

export interface GoalPin {
  age: number;
  label: string;
}

interface Props {
  bands: Band[];
  deflator: Float64Array;
  real: boolean;
  retireAge: number;
  minRetire: number;
  maxRetire: number;
  focusAge: number;
  goals: GoalPin[];
  onFocus: (age: number) => void;
  onRetire: (age: number) => void;
}

function niceStep(max: number, target = 4) {
  const raw = max / target;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * pow;
}

function tickLabel(t: number) {
  if (t === 0) return "0";
  const trim = (n: number) => String(parseFloat(n.toFixed(1)));
  if (t >= 1e7) return `${trim(t / 1e7)} Cr`;
  if (t >= 1e5) return `${trim(t / 1e5)} L`;
  return `${Math.round(t / 1e3)}K`;
}

/**
 * The whole financial life on one line: a cone of simulated futures, the
 * retirement marker (drag it), and a scrubber for reading any age.
 */
export function LifelineChart({ bands, deflator, real, retireAge, minRetire, maxRetire, focusAge, goals, onFocus, onRetire }: Props) {
  const wrap = React.useRef<HTMLDivElement>(null);
  const svg = React.useRef<SVGSVGElement>(null);
  const [width, setWidth] = React.useState(0);
  const mode = React.useRef<"idle" | "scrub" | "retire">("idle");
  const [grabbing, setGrabbing] = React.useState(false);

  React.useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const height = width < 520 ? 280 : 360;
  const m = { l: 50, r: 14, t: 34, b: 30 };
  const first = bands[0].age;
  const last = bands[bands.length - 1].age;
  const pw = Math.max(10, width - m.l - m.r);
  const ph = height - m.t - m.b;

  const v = (i: number, key: "p10" | "p25" | "p50" | "p75" | "p90") => (real ? bands[i][key] / deflator[i] : bands[i][key]);

  let maxMid = 1;
  let maxTop = 1;
  for (let i = 0; i < bands.length; i++) {
    maxMid = Math.max(maxMid, v(i, "p50"));
    maxTop = Math.max(maxTop, v(i, "p90"));
  }
  // Keep the middle outcome readable: very lucky futures may run off the top.
  const rawMax = Math.min(maxTop, maxMid * 2.4);
  const step = niceStep(rawMax);
  const yMax = Math.ceil(rawMax / step) * step;
  const ticks: number[] = [];
  for (let t = 0; t <= yMax + 1; t += step) ticks.push(t);

  const x = (age: number) => m.l + ((age - first) / (last - first)) * pw;
  const y = (val: number) => m.t + ph - (Math.min(val, yMax * 1.2) / yMax) * ph;

  const area = (lo: "p10" | "p25", hi: "p75" | "p90") => {
    let d = "";
    for (let i = 0; i < bands.length; i++) d += `${i ? "L" : "M"}${x(bands[i].age).toFixed(1)},${y(v(i, hi)).toFixed(1)}`;
    for (let i = bands.length - 1; i >= 0; i--) d += `L${x(bands[i].age).toFixed(1)},${y(v(i, lo)).toFixed(1)}`;
    return d + "Z";
  };
  let median = "";
  for (let i = 0; i < bands.length; i++) median += `${i ? "L" : "M"}${x(bands[i].age).toFixed(1)},${y(v(i, "p50")).toFixed(1)}`;

  const ageAt = (clientX: number) => {
    const rect = svg.current!.getBoundingClientRect();
    const a = first + ((clientX - rect.left - m.l) / pw) * (last - first);
    return Math.round(Math.max(first, Math.min(last, a)));
  };

  const move = (e: React.PointerEvent) => {
    if (mode.current === "retire") onRetire(Math.max(minRetire, Math.min(maxRetire, ageAt(e.clientX))));
    else if (mode.current === "scrub" || e.pointerType === "mouse") onFocus(ageAt(e.clientX));
  };
  const end = () => {
    mode.current = "idle";
    setGrabbing(false);
  };

  const span = last - first;
  const tickEvery = pw / span > 16 ? 5 : 10;
  const xTicks: number[] = [];
  for (let a = Math.ceil(first / tickEvery) * tickEvery; a <= last; a += tickEvery) xTicks.push(a);

  const fi = Math.max(0, Math.min(bands.length - 1, focusAge - first));
  const rx = x(retireAge);
  const fx = x(bands[fi].age);
  const labelRight = rx < m.l + pw * 0.7;

  return (
    <div ref={wrap} className="w-full select-none">
      {width > 0 && (
        <svg
          ref={svg}
          width={width}
          height={height}
          role="img"
          aria-label={`Savings from age ${first} to ${last}. Retirement at ${retireAge}. The middle outcome at retirement is ${formatINR(v(Math.max(0, Math.min(bands.length - 1, retireAge - first)), "p50"))}.`}
          style={{ touchAction: "pan-y", cursor: grabbing ? "grabbing" : "crosshair", display: "block" }}
          onPointerDown={(e) => {
            mode.current = "scrub";
            svg.current?.setPointerCapture(e.pointerId);
            onFocus(ageAt(e.clientX));
          }}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
        >
          <defs>
            <clipPath id="plot">
              <rect x={m.l} y={m.t - 6} width={pw} height={ph + 6} />
            </clipPath>
          </defs>

          {ticks.map((t) => (
            <g key={t}>
              <line x1={m.l} x2={m.l + pw} y1={y(t)} y2={y(t)} stroke={t === 0 ? "var(--axis)" : "var(--line)"} />
              <text x={m.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--muted)" className="tnum">
                {tickLabel(t)}
              </text>
            </g>
          ))}
          {xTicks.map((a) => (
            <text key={a} x={x(a)} y={height - 9} textAnchor="middle" fontSize="11" fill="var(--muted)" className="tnum">
              {a}
            </text>
          ))}

          <g clipPath="url(#plot)">
            <path d={area("p10", "p90")} fill="var(--band-wide)" />
            <path d={area("p25", "p75")} fill="var(--band-mid)" />
            <path d={median} fill="none" stroke="var(--median)" strokeWidth="2" strokeLinejoin="round" />
          </g>

          {rx - m.l > 84 && (
            <text x={(m.l + rx) / 2} y={m.t + 14} textAnchor="middle" fontSize="11" fill="var(--muted)">
              Working
            </text>
          )}
          {m.l + pw - rx > 84 && (
            <text x={(rx + m.l + pw) / 2} y={m.t + 14} textAnchor="middle" fontSize="11" fill="var(--muted)">
              Retired
            </text>
          )}

          {goals.map((g, i) => (
            <g key={i} transform={`translate(${x(g.age)},${m.t + ph})`}>
              <title>{g.label}</title>
              <rect x="-5" y="-5" width="10" height="10" transform="rotate(45)" fill="var(--ink)" stroke="var(--surface)" strokeWidth="2" />
            </g>
          ))}

          {/* scrubber */}
          <line x1={fx} x2={fx} y1={m.t} y2={m.t + ph} stroke="var(--axis)" />
          <circle cx={fx} cy={y(v(fi, "p50"))} r="5" fill="var(--median)" stroke="var(--surface)" strokeWidth="2" />
          <g transform={`translate(${Math.max(m.l + 20, Math.min(m.l + pw - 20, fx))},${height - 13})`}>
            <rect x="-20" y="-11" width="40" height="19" rx="9.5" fill="var(--ink)" />
            <text textAnchor="middle" y="3" fontSize="11" fontWeight="600" fill="var(--surface)" className="tnum">
              {bands[fi].age}
            </text>
          </g>

          {/* retirement marker */}
          <line x1={rx} x2={rx} y1={m.t} y2={m.t + ph} stroke="var(--s2)" strokeWidth="2" />
          <text x={labelRight ? rx + 16 : rx - 16} y={m.t - 14} textAnchor={labelRight ? "start" : "end"} fontSize="12" fontWeight="600" fill="var(--ink)">
            Retire at {retireAge}
          </text>
          <g
            transform={`translate(${rx},${m.t - 18})`}
            style={{ cursor: grabbing ? "grabbing" : "grab", touchAction: "none" }}
            onPointerDown={(e) => {
              e.stopPropagation();
              mode.current = "retire";
              setGrabbing(true);
              svg.current?.setPointerCapture(e.pointerId);
            }}
          >
            <circle r="22" fill="transparent" />
            <circle r="10" fill="var(--s2)" stroke="var(--surface)" strokeWidth="2" />
            <path d="M-3.5,-3.5 L-6.5,0 L-3.5,3.5 M3.5,-3.5 L6.5,0 L3.5,3.5" stroke="#fff" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </svg>
      )}
      {width === 0 && <div style={{ height: 280 }} />}
    </div>
  );
}

export function LifelineLegend() {
  const item = (swatch: React.ReactNode, label: string) => (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted">
      {swatch}
      {label}
    </span>
  );
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1">
      {item(<span className="h-0.5 w-4 rounded" style={{ background: "var(--median)" }} />, "Middle outcome")}
      {item(<span className="h-3 w-4 rounded-sm" style={{ background: "var(--band-mid)" }} />, "Half of futures")}
      {item(<span className="h-3 w-4 rounded-sm" style={{ background: "var(--band-wide)" }} />, "8 in 10 futures")}
      {item(<span className="h-2 w-2 rotate-45" style={{ background: "var(--ink)" }} />, "Goal")}
    </div>
  );
}
