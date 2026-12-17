"use client";

import * as React from "react";
import { ArrowUpRight, ChevronDown, Pencil } from "lucide-react";
import { usePlanner } from "@/lib/store";
import { usePlan, verdictFor } from "@/lib/use-plan";
import { SAFE_THRESHOLD, goalCost, spendingGoals, THIS_YEAR } from "@/lib/engine";
import { formatINR } from "@/lib/format";
import { LifelineChart, LifelineLegend } from "@/components/lifeline-chart";
import { SetupSheet } from "@/components/setup-sheet";
import { Button, Card, Dial, Meter, SectionTitle, Segmented, Stat, StatusChip } from "@/components/ui";

export default function LifelinePage() {
  const { profile, sim, freedom, levers, extraSip } = usePlan();
  const { setProfile, onboarded } = usePlanner();
  const [real, setReal] = React.useState<"today" | "future">("today");
  const [focus, setFocus] = React.useState<number | null>(null);
  const [setup, setSetup] = React.useState(false);

  const isReal = real === "today";
  const p = profile;
  const success = Math.round(sim.success);
  const verdict = verdictFor(sim.success);
  const years = sim.bands.length - 1;
  const focusAge = Math.max(p.currentAge, Math.min(p.lifeExpectancy, focus ?? p.retirementAge));
  const fi = focusAge - p.currentAge;
  const money = (v: number, i: number) => formatINR(isReal ? v / sim.deflator[i] : v);

  const headline =
    sim.success >= SAFE_THRESHOLD
      ? `You can retire at ${p.retirementAge}.`
      : sim.success >= 60
        ? `Retiring at ${p.retirementAge} will probably work.`
        : `Retiring at ${p.retirementAge} is a stretch.`;

  let sub: string;
  if (sim.success >= SAFE_THRESHOLD) {
    sub =
      freedom !== null && freedom < p.retirementAge
        ? `In fact ${freedom} already works — ${p.retirementAge - freedom} ${p.retirementAge - freedom === 1 ? "year" : "years"} sooner than you planned.`
        : `Your money lasts to ${p.lifeExpectancy} in ${success} of 100 simulated futures.`;
  } else {
    const fix =
      freedom !== null
        ? `${freedom} is the first age that clears ${SAFE_THRESHOLD}.`
        : extraSip
          ? `Investing ${formatINR(extraSip)} more a month would get you there.`
          : "";
    sub = `Your money lasts to ${p.lifeExpectancy} in ${success} of 100 simulated futures. ${fix}`;
  }

  const pins = spendingGoals(p)
    .map((g) => ({ age: p.currentAge + (g.targetYear - THIS_YEAR), label: `${g.name}: ${formatINR(goalCost(g, p.inflation))} in ${g.targetYear}` }))
    .filter((g) => g.age >= p.currentAge && g.age <= p.lifeExpectancy);

  const row = fi < years ? sim.ledger[fi] : null;
  const band = sim.bands[fi];
  const at = sim.bands[sim.retireIndex];

  return (
    <div className="space-y-6">
      {!onboarded && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border bg-accent-wash px-4 py-3">
          <p className="text-sm">
            <span className="font-semibold">This is a sample plan.</span> Six quick answers turn it into yours.
          </p>
          <Button variant="primary" size="sm" onClick={() => setSetup(true)}>
            Make it yours
          </Button>
        </div>
      )}

      <header className="rise">
        <div className="flex flex-wrap items-center gap-2">
          <StatusChip tone={verdict.tone}>{verdict.label}</StatusChip>
          {onboarded && (
            <Button variant="ghost" size="sm" onClick={() => setSetup(true)}>
              <Pencil className="h-3.5 w-3.5" /> Edit basics
            </Button>
          )}
        </div>
        <h1 className="mt-3 text-balance font-display text-[34px] font-semibold leading-[1.1] tracking-tight sm:text-5xl">
          {p.name ? `${p.name}, ${headline.charAt(0).toLowerCase()}${headline.slice(1)}` : headline}
        </h1>
        <p className="mt-3 max-w-2xl text-base text-muted sm:text-lg">{sub}</p>
      </header>

      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">Your savings, age {p.currentAge} to {p.lifeExpectancy}</h2>
            <p className="text-sm text-muted">Drag the orange marker to move retirement. Touch anywhere to read that age.</p>
          </div>
          <Segmented
            label="Rupee values"
            value={real}
            onChange={setReal}
            options={[
              { value: "today", label: "Today's ₹" },
              { value: "future", label: "Future ₹" },
            ]}
          />
        </div>
        <div className="mt-3">
          <LifelineLegend />
        </div>
        <div className="mt-2">
          <LifelineChart
            bands={sim.bands}
            deflator={sim.deflator}
            real={isReal}
            retireAge={p.retirementAge}
            minRetire={p.currentAge + 1}
            maxRetire={p.lifeExpectancy - 1}
            focusAge={focusAge}
            goals={pins}
            onFocus={setFocus}
            onRetire={(age) => setProfile({ retirementAge: age })}
          />
        </div>

        <div className="mt-3 rounded-lg bg-sunken p-4" aria-live="polite">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <p className="text-sm font-semibold">
              Age {band.age} · {band.year}
              <span className="ml-2 font-normal text-muted">{focusAge === p.retirementAge ? "the year you retire" : row?.retired === false ? "still working" : "retired"}</span>
            </p>
            <p className="text-xs text-muted">{isReal ? "in today's rupees" : "in that year's rupees"}</p>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
            <Mini label="Savings, middle outcome" value={money(band.p50, fi)} />
            <Mini label="8 in 10 futures" value={`${money(band.p10, fi)} – ${money(band.p90, fi)}`} />
            {row && !row.retired && <Mini label="Invested that year" value={money(row.invested, fi)} />}
            {row && row.retired && <Mini label="Spending that year" value={money(row.spending, fi)} />}
            {row && row.retired && row.income > 0 && <Mini label="Covered by other income" value={money(Math.min(row.income, row.spending), fi)} />}
            {row && row.goals > 0 && <Mini label="Goals paid that year" value={money(row.goals, fi)} />}
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-3">
        <Stat label="Chance the money lasts" value={`${success}%`} note={`${sim.runs} simulated futures, to age ${p.lifeExpectancy}`} />
        <Stat
          label="Earliest safe retirement"
          value={freedom !== null ? `Age ${freedom}` : "Not before 75"}
          note={`First age with ${SAFE_THRESHOLD}% odds or better`}
        />
        <Stat
          label={`Savings at ${p.retirementAge}`}
          value={money(at.p50, sim.retireIndex)}
          note={`Middle outcome, ${isReal ? "today's" : "future"} rupees`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-4 sm:p-5">
          <SectionTitle title="Your plan" hint="Move anything. The futures re-run instantly." />
          <div className="space-y-4">
            <Dial label="Retire at" value={p.retirementAge} display={`${p.retirementAge}`} min={p.currentAge + 1} max={Math.min(75, p.lifeExpectancy - 1)} onChange={(v) => setProfile({ retirementAge: v })} />
            <Dial label="Invest each month" value={p.monthlyInvestment} display={formatINR(p.monthlyInvestment)} min={0} max={Math.max(300000, p.monthlyInvestment * 2)} step={1000} onChange={(v) => setProfile({ monthlyInvestment: v })} />
            <Dial label="Raise that every year by" value={p.sipStepUp} display={`${p.sipStepUp}%`} min={0} max={20} onChange={(v) => setProfile({ sipStepUp: v })} />
            <Dial label="Monthly spending, in today's ₹" value={Math.round(p.annualExpenses / 12)} display={formatINR(p.annualExpenses / 12)} min={10000} max={Math.max(400000, Math.round(p.annualExpenses / 6))} step={1000} onChange={(v) => setProfile({ annualExpenses: v * 12 })} />
          </div>
          <details className="group mt-5 border-t pt-4">
            <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium">
              Assumptions
              <ChevronDown className="h-4 w-4 text-muted transition-transform group-open:rotate-180" />
            </summary>
            <div className="mt-4 space-y-4">
              <Dial label="Inflation" value={p.inflation} display={`${p.inflation}%`} min={3} max={10} step={0.5} onChange={(v) => setProfile({ inflation: v })} />
              <Dial label="Return while working" value={p.preRetirementReturn} display={`${p.preRetirementReturn}%`} min={5} max={15} step={0.5} onChange={(v) => setProfile({ preRetirementReturn: v })} />
              <Dial label="Return once retired" value={p.postRetirementReturn} display={`${p.postRetirementReturn}%`} min={4} max={12} step={0.5} onChange={(v) => setProfile({ postRetirementReturn: v })} />
              <Dial label="Plan to live until" value={p.lifeExpectancy} display={`${p.lifeExpectancy}`} min={Math.max(70, p.retirementAge + 1)} max={100} onChange={(v) => setProfile({ lifeExpectancy: v })} />
            </div>
          </details>
        </Card>

        <Card className="p-4 sm:p-5">
          <SectionTitle title="What moves the needle" hint="Each change tried on its own, against the same futures." />
          {sim.success >= 99 ? (
            <p className="text-sm text-muted">
              Nothing to fix: this plan survives nearly every simulated future.
              {freedom !== null && freedom < p.retirementAge ? ` You have room to retire as early as ${freedom}, or to spend more.` : ""}
            </p>
          ) : (
            <ul className="divide-y">
              {levers.map((l) => (
                <li key={l.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">{l.label}</p>
                      <p className="text-sm text-muted">{l.detail}</p>
                    </div>
                    <Button size="sm" onClick={() => setProfile(l.patch)}>
                      Apply <ArrowUpRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <div className="flex-1">
                      <Meter value={Math.min(100, success + l.delta)} reference={success} />
                    </div>
                    <span className="tnum w-24 text-right text-sm font-semibold">
                      {l.delta >= 0.5 ? `+${Math.round(l.delta)} points` : "no change"}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {sim.success < 99 && <p className="mt-3 text-xs text-muted">The tick marks today&apos;s {success}%. Bars show where each change would take you.</p>}
        </Card>
      </div>

      <Card className="p-4 sm:p-5">
        <details className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between text-base font-semibold">
            Year-by-year numbers
            <ChevronDown className="h-4 w-4 text-muted transition-transform group-open:rotate-180" />
          </summary>
          <div className="mt-4 max-h-96 overflow-auto">
            <table className="tnum w-full min-w-[520px] text-sm">
              <thead className="sticky top-0 bg-surface text-left text-muted">
                <tr>
                  <th className="py-2 pr-3 font-medium">Age</th>
                  <th className="py-2 pr-3 text-right font-medium">Cautious (1 in 10)</th>
                  <th className="py-2 pr-3 text-right font-medium">Middle</th>
                  <th className="py-2 pr-3 text-right font-medium">Lucky (1 in 10)</th>
                  <th className="py-2 text-right font-medium">In / out that year</th>
                </tr>
              </thead>
              <tbody>
                {sim.bands.map((b, i) => {
                  const r = i < years ? sim.ledger[i] : null;
                  const flow = r ? (r.retired ? -(r.spending - Math.min(r.income, r.spending)) - r.goals : r.invested - r.goals) : 0;
                  return (
                    <tr key={b.age} className="border-t">
                      <td className="py-1.5 pr-3">{b.age}{b.age === p.retirementAge ? " · retire" : ""}</td>
                      <td className="py-1.5 pr-3 text-right">{money(b.p10, i)}</td>
                      <td className="py-1.5 pr-3 text-right font-medium">{money(b.p50, i)}</td>
                      <td className="py-1.5 pr-3 text-right">{money(b.p90, i)}</td>
                      <td className="py-1.5 text-right">{r ? `${flow >= 0 ? "+" : "−"}${money(Math.abs(flow), i)}` : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </details>
      </Card>

      <p className="text-xs text-muted">
        How this works: {sim.runs} possible futures are simulated year by year with random market returns around your assumptions. Goals are paid from your savings in the year they fall due; property is not counted as spendable. This is a planning aid, not financial advice.
      </p>

      {setup && <SetupSheet onClose={() => setSetup(false)} />}
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-muted">{label}</p>
      <p className="tnum mt-0.5 text-sm font-semibold sm:text-base">{value}</p>
    </div>
  );
}
