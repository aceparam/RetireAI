"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2, CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-card border bg-surface", className)} {...props} />;
}

export function SectionTitle({ title, hint, action }: { title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <div>
        <h2 className="text-base font-semibold">{title}</h2>
        {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
      </div>
      {action}
    </div>
  );
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "quiet" | "ghost";
  size?: "sm" | "md";
};

export function Button({ className, variant = "quiet", size = "md", ...props }: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg font-medium transition-colors disabled:opacity-50",
        size === "sm" ? "h-8 px-3 text-sm" : "h-10 px-4 text-sm",
        variant === "primary" && "bg-accent text-white hover:brightness-110",
        variant === "quiet" && "border bg-surface hover:bg-sunken",
        variant === "ghost" && "text-muted hover:bg-sunken hover:text-ink",
        className,
      )}
      {...props}
    />
  );
}

export function StatusChip({ tone, children }: { tone: "good" | "warn" | "critical"; children: React.ReactNode }) {
  const Icon = tone === "good" ? CheckCircle2 : tone === "warn" ? CircleAlert : AlertTriangle;
  const color = tone === "good" ? "var(--good)" : tone === "warn" ? "var(--warn)" : "var(--critical)";
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border bg-surface py-1 pl-2 pr-3 text-sm font-medium">
      <Icon className="h-4 w-4" style={{ color }} aria-hidden />
      {children}
    </span>
  );
}

export function Stat({ label, value, note }: { label: string; value: React.ReactNode; note?: React.ReactNode }) {
  return (
    <div>
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold leading-tight sm:text-[28px]">{value}</p>
      {note && <p className="mt-1 text-sm text-muted">{note}</p>}
    </div>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg border bg-sunken p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
            value === o.value ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const inputClass =
  "h-10 w-full rounded-lg border bg-surface px-3 text-sm text-ink placeholder:text-muted focus-visible:outline-accent";

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(inputClass, props.className)} />;
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn(inputClass, "pr-8", props.className)} />;
}

/** Number box that shows Indian digit grouping when not focused. */
export function NumberInput({
  value,
  onChange,
  prefix,
  suffix,
  label,
  className,
}: {
  value: number;
  onChange: (v: number) => void;
  prefix?: string;
  suffix?: string;
  label: string;
  className?: string;
}) {
  const [draft, setDraft] = React.useState<string | null>(null);
  const ref = React.useRef<HTMLInputElement>(null);
  const editing = draft !== null;
  // On focus the grouping commas drop away; select the lot so typing replaces it.
  React.useLayoutEffect(() => {
    if (editing) ref.current?.select();
  }, [editing]);
  const shown = draft ?? (Number.isFinite(value) ? value.toLocaleString("en-IN", { maximumFractionDigits: 2 }) : "");
  return (
    <div className={cn("relative", className)}>
      {prefix && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">{prefix}</span>}
      <input
        ref={ref}
        aria-label={label}
        inputMode="decimal"
        value={shown}
        onFocus={() => setDraft(String(value ?? ""))}
        onBlur={() => setDraft(null)}
        onChange={(e) => {
          const raw = e.target.value.replace(/[^0-9.]/g, "");
          setDraft(raw);
          const n = parseFloat(raw);
          onChange(Number.isFinite(n) ? n : 0);
        }}
        className={cn(inputClass, "tnum", prefix && "pl-7", suffix && "pr-9")}
      />
      {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">{suffix}</span>}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

/** A labelled slider with its current value written out. */
export function Dial({
  label,
  value,
  display,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  display: string;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
}) {
  const fill = ((Math.min(max, Math.max(min, value)) - min) / (max - min)) * 100;
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-3">
        <span className="text-sm text-muted">{label}</span>
        <span className="tnum text-sm font-semibold">{display}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.min(max, Math.max(min, value))}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        style={{ "--fill": `${fill}%` } as React.CSSProperties}
      />
    </label>
  );
}

/** Horizontal meter: a 0–100 value on a track, optionally with a reference tick. */
export function Meter({ value, reference, color = "var(--accent)" }: { value: number; reference?: number; color?: string }) {
  return (
    <div className="relative h-2 rounded-full bg-sunken">
      <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, value))}%`, background: color }} />
      {reference !== undefined && (
        <div
          className="absolute -top-1 h-4 w-0.5 rounded bg-ink"
          style={{ left: `calc(${Math.max(0, Math.min(100, reference))}% - 1px)` }}
          aria-hidden
        />
      )}
    </div>
  );
}
