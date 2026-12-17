"use client";

import * as React from "react";
import { X } from "lucide-react";
import { PERSONA_PRESETS, usePlanner } from "@/lib/store";
import { investable } from "@/lib/engine";
import { Button, Field, NumberInput, TextInput } from "./ui";
import { cn } from "@/lib/utils";

const STARTS = [
  { key: "young" as const, label: "Starting out", hint: "20s–30s" },
  { key: "midCareer" as const, label: "Mid-career", hint: "35–50" },
  { key: "preRetiree" as const, label: "Nearly there", hint: "50+" },
];

/** Six answers turn the sample plan into yours. Everything else can wait. */
export function SetupSheet({ onClose }: { onClose: () => void }) {
  const { profile, replaceProfile, setOnboarded } = usePlanner();
  const [base, setBase] = React.useState<"young" | "midCareer" | "preRetiree">(
    profile.persona === "custom" ? "midCareer" : profile.persona,
  );
  const [f, setF] = React.useState({
    name: profile.name,
    age: profile.currentAge,
    retire: profile.retirementAge,
    spend: Math.round(profile.annualExpenses / 12),
    invest: profile.monthlyInvestment,
    saved: investable(profile.assets),
  });

  const pick = (key: typeof base) => {
    const p = PERSONA_PRESETS[key];
    setBase(key);
    setF((s) => ({ ...s, age: p.currentAge, retire: p.retirementAge, spend: Math.round(p.annualExpenses / 12), invest: p.monthlyInvestment, saved: investable(p.assets) }));
  };

  const save = () => {
    const p = PERSONA_PRESETS[base];
    const had = investable(p.assets);
    const ratio = had > 0 ? f.saved / had : 0;
    const age = Math.max(18, Math.min(80, Math.round(f.age)));
    replaceProfile({
      ...p,
      name: f.name.trim(),
      persona: base,
      currentAge: age,
      retirementAge: Math.max(age + 1, Math.round(f.retire)),
      lifeExpectancy: Math.max(p.lifeExpectancy, Math.round(f.retire) + 5),
      annualExpenses: f.spend * 12,
      monthlyInvestment: f.invest,
      assets: p.assets.map((a) => (a.class === "realEstate" ? a : { ...a, value: Math.round(a.value * ratio) })),
    });
    setOnboarded(true);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Set up your plan">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative max-h-[92vh] w-full overflow-y-auto rounded-t-2xl border bg-surface p-5 sm:max-w-md sm:rounded-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold">Make it yours</h2>
            <p className="mt-1 text-sm text-muted">Six answers. Rough numbers are fine — you can refine everything later.</p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          {STARTS.map((s) => (
            <button
              key={s.key}
              onClick={() => pick(s.key)}
              aria-pressed={base === s.key}
              className={cn("rounded-lg border p-2 text-left", base === s.key ? "border-accent bg-accent-wash" : "hover:bg-sunken")}
            >
              <span className="block text-sm font-medium">{s.label}</span>
              <span className="block text-xs text-muted">{s.hint}</span>
            </button>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <Field label="Your name (optional)">
              <TextInput value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="First name" />
            </Field>
          </div>
          <Field label="Your age">
            <NumberInput label="Your age" value={f.age} onChange={(v) => setF({ ...f, age: v })} />
          </Field>
          <Field label="Retire at">
            <NumberInput label="Retire at" value={f.retire} onChange={(v) => setF({ ...f, retire: v })} />
          </Field>
          <Field label="Monthly spending">
            <NumberInput label="Monthly spending" prefix="₹" value={f.spend} onChange={(v) => setF({ ...f, spend: v })} />
          </Field>
          <Field label="Monthly investing">
            <NumberInput label="Monthly investing" prefix="₹" value={f.invest} onChange={(v) => setF({ ...f, invest: v })} />
          </Field>
          <div className="col-span-2">
            <Field label="Invested so far" hint="Mutual funds, stocks, EPF, PPF, NPS, FDs — everything except property.">
              <NumberInput label="Invested so far" prefix="₹" value={f.saved} onChange={(v) => setF({ ...f, saved: v })} />
            </Field>
          </div>
        </div>

        <Button variant="primary" className="mt-5 w-full" onClick={save}>
          Show my lifeline
        </Button>
      </div>
    </div>
  );
}
