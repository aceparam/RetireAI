"use client";

import * as React from "react";
import { Trash2 } from "lucide-react";
import { usePlanner } from "@/lib/store";
import { SAFE_THRESHOLD, fireNumber, investable, retirementLadder, stressTests, successRate } from "@/lib/engine";
import { verdictFor } from "@/lib/use-plan";
import { formatINR } from "@/lib/format";
import { Button, Card, Dial, Meter, SectionTitle, StatusChip, TextInput } from "@/components/ui";
import { LadderChart } from "@/components/bars";

const toneColor = { good: "var(--good)", warn: "var(--warn)", critical: "var(--critical)" };

export default function LabPage() {
  const { profile: p, setProfile, scenarios, saveScenario, loadScenario, deleteScenario } = usePlanner();
  const settled = React.useDeferredValue(p);
  const [swr, setSwr] = React.useState(4);
  const [name, setName] = React.useState("");

  const base = React.useMemo(() => successRate(settled), [settled]);
  const tests = React.useMemo(() => stressTests(settled), [settled]);
  const ladder = React.useMemo(
    () => retirementLadder(settled, Math.max(settled.currentAge + 1, settled.retirementAge - 8), settled.retirementAge + 6),
    [settled],
  );
  const have = investable(p.assets);
  const fire = [
    { label: "Lean", hint: "60% of today's spending", spend: p.annualExpenses * 0.6 },
    { label: "Regular", hint: "Today's spending", spend: p.annualExpenses },
    { label: "Fat", hint: "150% of today's spending", spend: p.annualExpenses * 1.5 },
  ];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Stress lab</h1>
        <p className="mt-2 text-muted">Break your plan on purpose. Better to find the weak spot here than at 67.</p>
      </header>

      <Card className="p-4 sm:p-5">
        <SectionTitle title="When should you stop working?" hint="Each bar is a retirement age. Tap one to make it your plan." />
        <LadderChart data={ladder} selected={p.retirementAge} threshold={SAFE_THRESHOLD} onSelect={(age) => setProfile({ retirementAge: age })} />
      </Card>

      <Card className="p-4 sm:p-5">
        <SectionTitle title="What if things go wrong?" hint={`Today your plan survives ${Math.round(base)} of 100 futures. Here is each piece of bad luck on its own.`} />
        <ul className="divide-y">
          {tests.map((t) => {
            const v = verdictFor(t.success);
            const drop = Math.round(t.success - base);
            return (
              <li key={t.id} className="py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                  <div>
                    <p className="text-sm font-medium">{t.label}</p>
                    <p className="text-sm text-muted">{t.detail}</p>
                  </div>
                  <StatusChip tone={v.tone}>
                    <span className="tnum">{Math.round(t.success)}%</span>
                    <span className="font-normal text-muted">{drop === 0 ? "no change" : `${drop > 0 ? "+" : "−"}${Math.abs(drop)} points`}</span>
                  </StatusChip>
                </div>
                <div className="mt-3">
                  <Meter value={t.success} reference={base} color={toneColor[v.tone]} />
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-xs text-muted">The tick marks your plan as it stands.</p>
      </Card>

      <Card className="p-4 sm:p-5">
        <SectionTitle title="Your FIRE numbers" hint="The pot that could fund a lifestyle forever, at a chosen withdrawal rate." />
        <div className="max-w-sm">
          <Dial label="Withdraw each year" value={swr} display={`${swr}%`} min={2.5} max={5} step={0.25} onChange={setSwr} />
        </div>
        <ul className="mt-4 space-y-4">
          {fire.map((f) => {
            const target = fireNumber(f.spend, swr);
            const pct = Math.min(100, (have / target) * 100);
            return (
              <li key={f.label}>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-sm">
                    <span className="font-medium">{f.label}</span> <span className="text-muted">· {f.hint}</span>
                  </p>
                  <p className="tnum text-sm font-semibold">{formatINR(target)}</p>
                </div>
                <div className="mt-2">
                  <Meter value={pct} />
                </div>
                <p className="mt-1 text-xs text-muted">{pct >= 100 ? "You are already there." : `You have ${Math.round(pct)}% of it today.`}</p>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card className="p-4 sm:p-5">
        <SectionTitle title="Snapshots" hint="Save this version of your plan before you experiment, and come back to it." />
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            saveScenario(name.trim() || `Retire at ${p.retirementAge}`);
            setName("");
          }}
        >
          <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder={`Retire at ${p.retirementAge}`} aria-label="Snapshot name" />
          <Button variant="primary" type="submit">Save</Button>
        </form>
        {scenarios.length > 0 && (
          <ul className="mt-4 divide-y">
            {scenarios.map((sc) => (
              <li key={sc.id} className="flex items-center justify-between gap-3 py-3 last:pb-0">
                <div>
                  <p className="text-sm font-medium">{sc.name}</p>
                  <p className="text-xs text-muted">
                    Retire at {sc.profile.retirementAge} · invest {formatINR(sc.profile.monthlyInvestment)} a month · {new Date(sc.createdAt).toLocaleDateString("en-IN")}
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button size="sm" onClick={() => loadScenario(sc.id)}>Restore</Button>
                  <Button variant="ghost" size="sm" onClick={() => deleteScenario(sc.id)} aria-label={`Delete ${sc.name}`} className="px-2">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
