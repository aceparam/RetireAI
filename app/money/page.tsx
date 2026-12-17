"use client";

import * as React from "react";
import { Plus, Trash2 } from "lucide-react";
import { usePlanner } from "@/lib/store";
import { ASSET_CLASSES, THIS_YEAR, allocation, equityShare, goalCost, investable, netWorth, totalAssets, totalDebt } from "@/lib/engine";
import { formatINR } from "@/lib/format";
import { AssetClass, Goal, IncomeSource, Liability } from "@/lib/types";
import { Button, Card, Field, NumberInput, SectionTitle, Select, Stat, TextInput } from "@/components/ui";
import { SplitBar } from "@/components/bars";

const LOAN_TYPES: [Liability["type"], string][] = [
  ["homeLoan", "Home loan"],
  ["carLoan", "Car loan"],
  ["personalLoan", "Personal loan"],
  ["educationLoan", "Education loan"],
  ["creditCard", "Credit card"],
  ["other", "Other"],
];
const GOAL_TYPES: [Goal["type"], string][] = [
  ["education", "Education"],
  ["marriage", "Wedding"],
  ["house", "Home"],
  ["vehicle", "Vehicle"],
  ["travel", "Travel"],
  ["other", "Other"],
];
const INCOME_TYPES: [IncomeSource["type"], string][] = [
  ["pension", "Pension"],
  ["rental", "Rent"],
  ["annuity", "Annuity"],
  ["dividend", "Dividends"],
  ["other", "Other"],
];

function Remove({ onClick, what }: { onClick: () => void; what: string }) {
  return (
    <Button variant="ghost" size="sm" onClick={onClick} aria-label={`Remove ${what}`} className="px-2">
      <Trash2 className="h-4 w-4" />
    </Button>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 items-end gap-3 border-t py-4 first:border-t-0 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_minmax(0,1.4fr)_minmax(0,1fr)_auto]">{children}</div>;
}

export default function MoneyPage() {
  const s = usePlanner();
  const p = s.profile;
  const parts = allocation(p.assets);
  const equity = Math.round(equityShare(p.assets));
  const guide = Math.max(20, Math.min(80, 100 - p.currentAge));
  const goals = p.goals.filter((g) => g.type !== "emergency");

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Your money</h1>
        <p className="mt-2 text-muted">What you own, what you owe, and what lies ahead. Every change flows straight into your lifeline.</p>
      </header>

      <div className="grid grid-cols-2 gap-x-8 gap-y-5 sm:grid-cols-4">
        <Stat label="Net worth" value={formatINR(netWorth(p))} />
        <Stat label="You own" value={formatINR(totalAssets(p.assets))} />
        <Stat label="You owe" value={formatINR(totalDebt(p.liabilities))} />
        <Stat label="Spendable in retirement" value={formatINR(investable(p.assets))} note="Excludes property" />
      </div>

      {parts.length > 0 && (
        <Card className="p-4 sm:p-5">
          <SectionTitle title="Where it sits" />
          <SplitBar parts={parts} />
          <p className="mt-4 text-sm text-muted">
            {equity}% of your spendable money is in equity. A common rule of thumb for age {p.currentAge} is around {guide}%
            {Math.abs(equity - guide) <= 12 ? " — you are close to it." : equity > guide ? " — you are taking more market risk than that." : " — you have room for more growth."}
          </p>
        </Card>
      )}

      <Card className="p-4 sm:p-5">
        <SectionTitle
          title="What you own"
          action={
            <Button size="sm" onClick={() => s.addAsset({ name: "", class: "equityMF", value: 0 })}>
              <Plus className="h-4 w-4" /> Add
            </Button>
          }
        />
        {p.assets.map((a) => (
          <div key={a.id} className="grid grid-cols-2 items-end gap-3 border-t py-4 first:border-t-0 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,2fr)_minmax(0,1.5fr)_minmax(0,1.5fr)_auto]">
            <div className="col-span-2 sm:col-span-1">
              <Field label="Name">
                <TextInput value={a.name} placeholder={ASSET_CLASSES[a.class].label} onChange={(e) => s.updateAsset(a.id, { name: e.target.value })} />
              </Field>
            </div>
            <Field label="Type">
              <Select value={a.class} onChange={(e) => s.updateAsset(a.id, { class: e.target.value as AssetClass })}>
                {(Object.keys(ASSET_CLASSES) as AssetClass[]).map((k) => (
                  <option key={k} value={k}>{ASSET_CLASSES[k].label}</option>
                ))}
              </Select>
            </Field>
            <Field label="Value">
              <NumberInput label="Value" prefix="₹" value={a.value} onChange={(v) => s.updateAsset(a.id, { value: v })} />
            </Field>
            <div className="col-span-2 flex justify-end sm:col-span-1">
              <Remove onClick={() => s.removeAsset(a.id)} what={a.name || "asset"} />
            </div>
          </div>
        ))}
        {p.assets.length === 0 && <p className="text-sm text-muted">Nothing here yet. Add your first investment.</p>}
      </Card>

      <Card className="p-4 sm:p-5">
        <SectionTitle
          title="What you owe"
          hint="Loans reduce your net worth. Keep their EMIs inside your monthly spending figure."
          action={
            <Button size="sm" onClick={() => s.addLiability({ name: "", type: "homeLoan", balance: 0, interestRate: 8.5, emi: 0 })}>
              <Plus className="h-4 w-4" /> Add
            </Button>
          }
        />
        {p.liabilities.map((l) => (
          <Row key={l.id}>
            <div className="col-span-2 sm:col-span-1">
              <Field label="Name">
                <TextInput value={l.name} placeholder="e.g. Home loan" onChange={(e) => s.updateLiability(l.id, { name: e.target.value })} />
              </Field>
            </div>
            <Field label="Type">
              <Select value={l.type} onChange={(e) => s.updateLiability(l.id, { type: e.target.value as Liability["type"] })}>
                {LOAN_TYPES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </Select>
            </Field>
            <Field label="Outstanding">
              <NumberInput label="Outstanding" prefix="₹" value={l.balance} onChange={(v) => s.updateLiability(l.id, { balance: v })} />
            </Field>
            <Field label="EMI">
              <NumberInput label="EMI" prefix="₹" value={l.emi} onChange={(v) => s.updateLiability(l.id, { emi: v })} />
            </Field>
            <div className="flex justify-end">
              <Remove onClick={() => s.removeLiability(l.id)} what={l.name || "loan"} />
            </div>
          </Row>
        ))}
        {p.liabilities.length === 0 && <p className="text-sm text-muted">No loans. Nothing owed.</p>}
      </Card>

      <Card className="p-4 sm:p-5">
        <SectionTitle
          title="Big things ahead"
          hint="Each goal is paid out of your savings in its year, and shows as a diamond on your lifeline."
          action={
            <Button size="sm" onClick={() => s.addGoal({ name: "", type: "other", targetAmount: 1000000, targetYear: THIS_YEAR + 5, currentSaved: 0, priority: "medium", inflateToTarget: true })}>
              <Plus className="h-4 w-4" /> Add
            </Button>
          }
        />
        {goals.map((g) => (
          <Row key={g.id}>
            <div className="col-span-2 sm:col-span-1">
              <Field label="Goal">
                <TextInput value={g.name} placeholder="e.g. Daughter's college" onChange={(e) => s.updateGoal(g.id, { name: e.target.value })} />
              </Field>
            </div>
            <Field label="Type">
              <Select value={g.type} onChange={(e) => s.updateGoal(g.id, { type: e.target.value as Goal["type"] })}>
                {GOAL_TYPES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </Select>
            </Field>
            <Field label="Cost in today's ₹" hint={`About ${formatINR(goalCost(g, p.inflation))} by ${g.targetYear}`}>
              <NumberInput label="Cost in today's rupees" prefix="₹" value={g.targetAmount} onChange={(v) => s.updateGoal(g.id, { targetAmount: v, inflateToTarget: true })} />
            </Field>
            <Field label="Year">
              <Select value={g.targetYear} onChange={(e) => s.updateGoal(g.id, { targetYear: parseInt(e.target.value, 10) })}>
                {Array.from({ length: Math.max(1, p.lifeExpectancy - p.currentAge) }, (_, i) => THIS_YEAR + i).map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </Select>
            </Field>
            <div className="flex justify-end">
              <Remove onClick={() => s.removeGoal(g.id)} what={g.name || "goal"} />
            </div>
          </Row>
        ))}
        {goals.length === 0 && <p className="text-sm text-muted">No big expenses planned. Add a wedding, a home, or a child&apos;s education to see what it costs your retirement.</p>}
      </Card>

      <Card className="p-4 sm:p-5">
        <SectionTitle
          title="Income after you retire"
          hint="Pension, rent or an annuity. It reduces what you draw from savings every year."
          action={
            <Button size="sm" onClick={() => s.addIncome({ name: "", type: "pension", monthlyAmount: 20000, growthRate: 0, taxable: true })}>
              <Plus className="h-4 w-4" /> Add
            </Button>
          }
        />
        {p.incomeSources.map((i) => (
          <Row key={i.id}>
            <div className="col-span-2 sm:col-span-1">
              <Field label="Source">
                <TextInput value={i.name} placeholder="e.g. Flat in Pune" onChange={(e) => s.updateIncome(i.id, { name: e.target.value })} />
              </Field>
            </div>
            <Field label="Type">
              <Select value={i.type} onChange={(e) => s.updateIncome(i.id, { type: e.target.value as IncomeSource["type"] })}>
                {INCOME_TYPES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </Select>
            </Field>
            <Field label="Per month, at retirement">
              <NumberInput label="Per month at retirement" prefix="₹" value={i.monthlyAmount} onChange={(v) => s.updateIncome(i.id, { monthlyAmount: v })} />
            </Field>
            <Field label="Grows">
              <NumberInput label="Yearly growth" suffix="%" value={i.growthRate} onChange={(v) => s.updateIncome(i.id, { growthRate: v })} />
            </Field>
            <div className="flex justify-end">
              <Remove onClick={() => s.removeIncome(i.id)} what={i.name || "income"} />
            </div>
          </Row>
        ))}
        {p.incomeSources.length === 0 && <p className="text-sm text-muted">None yet. Your savings will carry all of your spending.</p>}
      </Card>
    </div>
  );
}
