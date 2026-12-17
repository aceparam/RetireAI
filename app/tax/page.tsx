"use client";

import * as React from "react";
import { usePlanner } from "@/lib/store";
import { compareRegimes, equityLTCG, taxSavingTips } from "@/lib/tax";
import { formatINR } from "@/lib/format";
import { Card, Field, NumberInput, SectionTitle, Segmented } from "@/components/ui";

export default function TaxPage() {
  const { profile: p, setProfile } = usePlanner();
  const [health, setHealth] = React.useState(25000);
  const [homeLoan, setHomeLoan] = React.useState(p.liabilities.some((l) => l.type === "homeLoan") ? 200000 : 0);
  const [gains, setGains] = React.useState(200000);

  const input = { grossIncome: p.annualIncome, section80C: p.section80C, section80D: health, npsContribution: p.npsContribution, homeLoanInterest: homeLoan, otherDeductions: 0 };
  const c = compareRegimes(input);
  const tips = taxSavingTips({ ...input, regime: p.taxRegime });
  const max = Math.max(c.old.totalTax, c.new.totalTax, 1);
  const rows = [
    { key: "new" as const, label: "New regime", r: c.new },
    { key: "old" as const, label: "Old regime", r: c.old },
  ];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          {c.savings < 1 ? "Both regimes cost you the same." : `The ${c.better} regime saves you ${formatINR(c.savings)} a year.`}
        </h1>
        <p className="mt-2 text-muted">Salaried individual under 60, using FY 2025-26 slabs. Surcharge on very high incomes is not included.</p>
      </header>

      <Card className="p-4 sm:p-5">
        <SectionTitle title="Tax for the year" />
        <ul className="space-y-4">
          {rows.map(({ key, label, r }) => (
            <li key={key}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="font-medium">
                  {label}
                  {c.better === key && c.savings >= 1 && <span className="ml-2 font-normal text-good-ink">✓ lower</span>}
                </span>
                <span className="tnum font-semibold">{formatINR(r.totalTax, { compact: false })}</span>
              </div>
              <div className="mt-2 h-5 rounded bg-sunken">
                <div className="h-full rounded" style={{ width: `${(r.totalTax / max) * 100}%`, minWidth: r.totalTax > 0 ? 4 : 0, background: "var(--s1)" }} />
              </div>
              <p className="tnum mt-1 text-xs text-muted">
                Taxable {formatINR(r.taxableIncome)} after {formatINR(r.totalDeductions)} of deductions · {r.effectiveRate.toFixed(1)}% of income · take-home {formatINR(r.takeHome / 12)} a month
              </p>
            </li>
          ))}
        </ul>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-4 sm:p-5">
          <SectionTitle title="Your figures" hint="Deductions only count under the old regime." />
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <Field label="Gross income for the year">
                <NumberInput label="Gross income" prefix="₹" value={p.annualIncome} onChange={(v) => setProfile({ annualIncome: v })} />
              </Field>
            </div>
            <Field label="80C (max ₹1.5 L)">
              <NumberInput label="Section 80C" prefix="₹" value={p.section80C} onChange={(v) => setProfile({ section80C: v })} />
            </Field>
            <Field label="NPS 80CCD(1B) (max ₹50K)">
              <NumberInput label="NPS" prefix="₹" value={p.npsContribution} onChange={(v) => setProfile({ npsContribution: v })} />
            </Field>
            <Field label="Health insurance 80D">
              <NumberInput label="Section 80D" prefix="₹" value={health} onChange={setHealth} />
            </Field>
            <Field label="Home-loan interest (max ₹2 L)">
              <NumberInput label="Home loan interest" prefix="₹" value={homeLoan} onChange={setHomeLoan} />
            </Field>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <span className="text-sm text-muted">Regime you file under</span>
            <Segmented label="Tax regime" value={p.taxRegime} onChange={(v) => setProfile({ taxRegime: v })} options={[{ value: "new", label: "New" }, { value: "old", label: "Old" }]} />
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="p-4 sm:p-5">
            <SectionTitle title="Ways to pay less" />
            <ul className="divide-y">
              {tips.map((t) => (
                <li key={t.title} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium">{t.title}</p>
                    {t.potentialSaving > 0 && <span className="tnum shrink-0 text-sm font-semibold">save {formatINR(t.potentialSaving)}</span>}
                  </div>
                  <p className="mt-0.5 text-sm text-muted">{t.detail}</p>
                </li>
              ))}
              {tips.length === 0 && <li className="text-sm text-muted">You have used every deduction we track.</li>}
            </ul>
          </Card>

          <Card className="p-4 sm:p-5">
            <SectionTitle title="Selling equity this year?" hint="Long-term gains are taxed at 12.5% beyond the first ₹1.25 L." />
            <Field label="Long-term gains you plan to book">
              <NumberInput label="Long-term gains" prefix="₹" value={gains} onChange={setGains} />
            </Field>
            <p className="tnum mt-3 text-sm">
              Tax on that: <span className="font-semibold">{formatINR(equityLTCG(gains), { compact: false })}</span>
              <span className="text-muted"> · booking up to ₹1.25 L each year keeps it at zero.</span>
            </p>
          </Card>
        </div>
      </div>
    </div>
  );
}
