// The RetireAI engine: one year-by-year simulation of a whole financial life.
//
// Every number in the app comes from `simulate()`. The same loop runs once with
// expected returns (the "plan" line) and hundreds of times with random returns
// (the cone), so goals, retirement income and withdrawals are always counted
// the same way everywhere.

import { Asset, AssetClass, Goal, Liability, ProfileInputs } from "./types";

export const THIS_YEAR = new Date().getFullYear();

/** Success rate at which we call a retirement age "safe". */
export const SAFE_THRESHOLD = 85;

// ---------------------------------------------------------------------------
// Asset classes, grouped into the six buckets the charts show
// ---------------------------------------------------------------------------

export type Bucket = "equity" | "debt" | "retirement" | "gold" | "cash" | "property";

export const BUCKETS: { key: Bucket; label: string }[] = [
  { key: "equity", label: "Equity" },
  { key: "retirement", label: "EPF, PPF & NPS" },
  { key: "debt", label: "Debt" },
  { key: "gold", label: "Gold" },
  { key: "cash", label: "Cash & FD" },
  { key: "property", label: "Property" },
];

export const ASSET_CLASSES: Record<
  AssetClass,
  { label: string; bucket: Bucket; expectedReturn: number; volatility: number }
> = {
  equityMF: { label: "Equity mutual funds", bucket: "equity", expectedReturn: 12, volatility: 18 },
  stocks: { label: "Direct stocks", bucket: "equity", expectedReturn: 13, volatility: 24 },
  bonds: { label: "Bonds & debt funds", bucket: "debt", expectedReturn: 7, volatility: 5 },
  gold: { label: "Gold", bucket: "gold", expectedReturn: 8, volatility: 14 },
  cash: { label: "Cash & FD", bucket: "cash", expectedReturn: 6, volatility: 1 },
  realEstate: { label: "Real estate", bucket: "property", expectedReturn: 8, volatility: 12 },
  nps: { label: "NPS", bucket: "retirement", expectedReturn: 10, volatility: 10 },
  epf: { label: "EPF", bucket: "retirement", expectedReturn: 8.25, volatility: 1 },
  ppf: { label: "PPF", bucket: "retirement", expectedReturn: 7.1, volatility: 1 },
};

export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export const totalAssets = (assets: Asset[]) => sum(assets.map((a) => a.value || 0));
export const totalDebt = (liabilities: Liability[]) => sum(liabilities.map((l) => l.balance || 0));
export const netWorth = (p: ProfileInputs) => totalAssets(p.assets) - totalDebt(p.liabilities);

/** What can actually be spent in retirement: everything except property. */
export const investable = (assets: Asset[]) =>
  sum(assets.filter((a) => a.class !== "realEstate").map((a) => a.value || 0));

export function allocation(assets: Asset[]): { key: Bucket; label: string; value: number; pct: number }[] {
  const total = totalAssets(assets);
  return BUCKETS.map((b) => {
    const value = sum(assets.filter((a) => ASSET_CLASSES[a.class].bucket === b.key).map((a) => a.value || 0));
    return { ...b, value, pct: total > 0 ? (value / total) * 100 : 0 };
  }).filter((b) => b.value > 0);
}

export function equityShare(assets: Asset[]): number {
  const base = investable(assets);
  if (base <= 0) return 0;
  return (sum(assets.filter((a) => ASSET_CLASSES[a.class].bucket === "equity").map((a) => a.value)) / base) * 100;
}

/** Value-weighted volatility of the spendable portfolio (%, ignores correlation). */
export function portfolioVolatility(assets: Asset[]): number {
  const base = investable(assets);
  if (base <= 0) return 12;
  const v = sum(
    assets.filter((a) => a.class !== "realEstate").map((a) => (a.value / base) * ASSET_CLASSES[a.class].volatility),
  );
  return clamp(v, 3, 25);
}

// ---------------------------------------------------------------------------
// The yearly ledger
// ---------------------------------------------------------------------------

export interface YearRow {
  age: number;
  year: number;
  /** Corpus at the start of this year of life. */
  corpus: number;
  /** Invested during the year (working years). */
  invested: number;
  /** Living costs during the year (retired years). */
  spending: number;
  /** Pension, rent and other income during the year (retired years). */
  income: number;
  /** One-off goals paid this year. */
  goals: number;
  retired: boolean;
}

interface Prepared {
  years: number;
  retireIndex: number;
  start: number;
  invested: Float64Array;
  spending: Float64Array;
  income: Float64Array;
  goals: Float64Array;
  preMu: number;
  postMu: number;
  preSigma: number;
  postSigma: number;
  deflator: Float64Array;
  /** Year index hit by a one-off market fall (-1 = none) and its size. */
  crashIndex: number;
  crashFactor: number;
}

export function goalCost(g: Goal, inflation: number): number {
  const yrs = Math.max(0, g.targetYear - THIS_YEAR);
  return g.inflateToTarget ? g.targetAmount * Math.pow(1 + inflation / 100, yrs) : g.targetAmount;
}

/** Goals that take money out of the corpus (an emergency fund is kept, not spent). */
export const spendingGoals = (p: ProfileInputs) => p.goals.filter((g) => g.type !== "emergency");

function prepare(p: ProfileInputs): Prepared {
  const years = Math.max(1, Math.round(p.lifeExpectancy - p.currentAge));
  const retireIndex = clamp(Math.round(p.retirementAge - p.currentAge), 0, years);
  const infl = p.inflation / 100;
  const invested = new Float64Array(years);
  const spending = new Float64Array(years);
  const income = new Float64Array(years);
  const goals = new Float64Array(years);
  const deflator = new Float64Array(years + 1);

  for (let i = 0; i <= years; i++) deflator[i] = Math.pow(1 + infl, i);
  for (let i = 0; i < years; i++) {
    if (i < retireIndex) {
      invested[i] = p.monthlyInvestment * 12 * Math.pow(1 + p.sipStepUp / 100, i);
    } else {
      spending[i] = p.annualExpenses * deflator[i];
      const sinceRetire = i - retireIndex;
      for (const s of p.incomeSources) {
        income[i] += s.monthlyAmount * 12 * Math.pow(1 + s.growthRate / 100, sinceRetire);
      }
    }
  }
  for (const g of spendingGoals(p)) {
    const i = g.targetYear - THIS_YEAR;
    if (i >= 0 && i < years) goals[i] += goalCost(g, p.inflation);
  }

  const vol = portfolioVolatility(p.assets) / 100;
  return {
    years,
    retireIndex,
    start: investable(p.assets),
    invested,
    spending,
    income,
    goals,
    preMu: Math.log(1 + p.preRetirementReturn / 100),
    postMu: Math.log(1 + p.postRetirementReturn / 100),
    preSigma: vol,
    // A retired portfolio is assumed to be de-risked.
    postSigma: Math.max(0.04, vol * 0.6),
    deflator,
    crashIndex: -1,
    crashFactor: 1,
  };
}

/**
 * Walks one life. `shock(i)` is a standard-normal draw for year i (0 = the
 * expected-return path). Returns false if the money ran out before the end.
 */
function walk(pre: Prepared, shock: (i: number) => number, out: Float64Array): number {
  let corpus = pre.start;
  let depletedAt = -1;
  out[0] = corpus;
  for (let i = 0; i < pre.years; i++) {
    const retired = i >= pre.retireIndex;
    const mu = retired ? pre.postMu : pre.preMu;
    const sigma = retired ? pre.postSigma : pre.preSigma;
    const z = shock(i);
    // Lognormal return whose mean is the stated expected return.
    let growth = z === 0 ? Math.exp(mu) : Math.exp(mu - (sigma * sigma) / 2 + sigma * z);
    if (i === pre.crashIndex) growth = pre.crashFactor;

    if (retired) {
      // Money for the year leaves at the start; the rest stays invested.
      const draw = pre.spending[i] - pre.income[i] + pre.goals[i];
      if (draw > corpus && depletedAt < 0) depletedAt = i;
      corpus = Math.max(0, corpus - draw) * growth;
    } else {
      corpus = Math.max(0, corpus - pre.goals[i]) * growth + pre.invested[i] * Math.sqrt(growth);
    }
    out[i + 1] = corpus;
  }
  return depletedAt;
}

// Small, fast, seedable PRNG so every screen shows the same futures.
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SHOCK_CACHE = new Map<string, Float64Array[]>();
/** The same set of random futures is reused for every comparison (common random numbers). */
function shocks(runs: number, years: number): Float64Array[] {
  const key = `${runs}`;
  let set = SHOCK_CACHE.get(key);
  if (!set) {
    const rand = mulberry32(20260101 + runs);
    set = Array.from({ length: runs }, () => {
      const row = new Float64Array(90);
      for (let i = 0; i < 90; i += 2) {
        const u = Math.max(rand(), 1e-12);
        const v = rand();
        const r = Math.sqrt(-2 * Math.log(u));
        row[i] = r * Math.cos(2 * Math.PI * v);
        row[i + 1] = r * Math.sin(2 * Math.PI * v);
      }
      return row;
    });
    SHOCK_CACHE.set(key, set);
  }
  void years;
  return set;
}

/** Share of simulated futures (0–100) in which the money lasts for life. */
export function successRate(p: ProfileInputs, runs = 500, crash?: { atAge: number; fall: number }): number {
  const pre = prepare(p);
  if (crash) {
    pre.crashIndex = Math.round(crash.atAge - p.currentAge);
    pre.crashFactor = 1 - crash.fall;
  }
  const set = shocks(runs, pre.years);
  const out = new Float64Array(pre.years + 1);
  let ok = 0;
  for (let r = 0; r < runs; r++) {
    const row = set[r];
    if (walk(pre, (i) => row[i], out) < 0) ok++;
  }
  return (ok / runs) * 100;
}

export interface Band {
  age: number;
  year: number;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
  plan: number;
}

export interface Simulation {
  runs: number;
  /** % of futures where the money lasts to life expectancy. */
  success: number;
  /** Corpus by age. Nominal rupees; use `real()` to convert. */
  bands: Band[];
  ledger: YearRow[];
  /** Age the money runs out on the expected-return path, or null. */
  planDepletionAge: number | null;
  /** Age by which half of the failing futures have run out, or null if <1% fail. */
  typicalDepletionAge: number | null;
  corpusAtRetirement: { plan: number; p10: number; p50: number; p90: number };
  /** Divide a nominal amount at year-index i by deflator[i] to get today's rupees. */
  deflator: Float64Array;
  retireIndex: number;
}

export function simulate(p: ProfileInputs, runs = 500): Simulation {
  const pre = prepare(p);
  const n = pre.years + 1;
  const set = shocks(runs, pre.years);

  const plan = new Float64Array(n);
  const planDepleted = walk(pre, () => 0, plan);

  const paths: Float64Array[] = [];
  const depletions: number[] = [];
  let ok = 0;
  for (let r = 0; r < runs; r++) {
    const out = new Float64Array(n);
    const row = set[r];
    const d = walk(pre, (i) => row[i], out);
    if (d < 0) ok++;
    else depletions.push(d);
    paths.push(out);
  }

  const column = new Float64Array(runs);
  const q = (f: number) => column[Math.min(runs - 1, Math.floor(f * runs))];
  const bands: Band[] = [];
  for (let i = 0; i < n; i++) {
    for (let r = 0; r < runs; r++) column[r] = paths[r][i];
    column.sort();
    bands.push({
      age: p.currentAge + i,
      year: THIS_YEAR + i,
      p10: q(0.1),
      p25: q(0.25),
      p50: q(0.5),
      p75: q(0.75),
      p90: q(0.9),
      plan: plan[i],
    });
  }

  const ledger: YearRow[] = [];
  for (let i = 0; i < pre.years; i++) {
    ledger.push({
      age: p.currentAge + i,
      year: THIS_YEAR + i,
      corpus: plan[i],
      invested: pre.invested[i],
      spending: pre.spending[i],
      income: pre.income[i],
      goals: pre.goals[i],
      retired: i >= pre.retireIndex,
    });
  }

  depletions.sort((a, b) => a - b);
  const at = bands[pre.retireIndex];
  return {
    runs,
    success: (ok / runs) * 100,
    bands,
    ledger,
    planDepletionAge: planDepleted >= 0 ? p.currentAge + planDepleted : null,
    typicalDepletionAge:
      depletions.length >= runs * 0.01 ? p.currentAge + depletions[Math.floor(depletions.length / 2)] : null,
    corpusAtRetirement: { plan: at.plan, p10: at.p10, p50: at.p50, p90: at.p90 },
    deflator: pre.deflator,
    retireIndex: pre.retireIndex,
  };
}

// ---------------------------------------------------------------------------
// Questions asked of the simulation
// ---------------------------------------------------------------------------

/** Earliest retirement age that survives in at least `threshold`% of futures. */
export function freedomAge(p: ProfileInputs, threshold = SAFE_THRESHOLD, runs = 500): number | null {
  const last = Math.min(75, p.lifeExpectancy - 1);
  for (let age = p.currentAge; age <= last; age++) {
    if (successRate({ ...p, retirementAge: age }, runs) >= threshold) return age;
  }
  return null;
}

/** Success rate for each candidate retirement age. */
export function retirementLadder(p: ProfileInputs, from: number, to: number, runs = 500) {
  const out: { age: number; success: number }[] = [];
  for (let age = Math.max(from, p.currentAge); age <= Math.min(to, p.lifeExpectancy - 1); age++) {
    out.push({ age, success: successRate({ ...p, retirementAge: age }, runs) });
  }
  return out;
}

/** Extra monthly investment (from today) needed to reach the safe threshold. */
export function sipToBeSafe(p: ProfileInputs, threshold = SAFE_THRESHOLD, runs = 500): number | null {
  if (p.retirementAge <= p.currentAge) return null;
  if (successRate(p, runs) >= threshold) return 0;
  let lo = 0;
  let hi = Math.max(20000, p.monthlyInvestment * 2);
  let tries = 0;
  while (successRate({ ...p, monthlyInvestment: p.monthlyInvestment + hi }, runs) < threshold) {
    hi *= 2;
    if (++tries > 8) return null;
  }
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) / 2;
    if (successRate({ ...p, monthlyInvestment: p.monthlyInvestment + mid }, runs) >= threshold) hi = mid;
    else lo = mid;
  }
  return Math.ceil(hi / 500) * 500;
}

export interface Lever {
  id: string;
  label: string;
  detail: string;
  /** Change in success rate, in percentage points. */
  delta: number;
  patch: Partial<ProfileInputs>;
}

/** Tries each realistic change on its own and reports what it does to the odds. */
export function levers(p: ProfileInputs, runs = 500): Lever[] {
  const base = successRate(p, runs);
  const working = p.retirementAge > p.currentAge;
  const candidates: Omit<Lever, "delta">[] = [];

  if (working) {
    const more = Math.max(5000, Math.round((p.monthlyInvestment * 0.2) / 1000) * 1000);
    candidates.push({
      id: "invest",
      label: `Invest ${compact(more)} more each month`,
      detail: `${compact(p.monthlyInvestment)} → ${compact(p.monthlyInvestment + more)} a month`,
      patch: { monthlyInvestment: p.monthlyInvestment + more },
    });
    if (p.sipStepUp < 10) {
      candidates.push({
        id: "stepup",
        label: "Raise your investment 10% every year",
        detail: `Step-up ${p.sipStepUp}% → 10% a year`,
        patch: { sipStepUp: 10 },
      });
    }
  }
  if (p.retirementAge + 2 < p.lifeExpectancy) {
    candidates.push({
      id: "later",
      label: "Work two more years",
      detail: `Retire at ${p.retirementAge + 2} instead of ${p.retirementAge}`,
      patch: { retirementAge: p.retirementAge + 2 },
    });
  }
  const less = Math.round((p.annualExpenses * 0.9) / 1000) * 1000;
  candidates.push({
    id: "spend",
    label: "Live on 10% less",
    detail: `${compact(p.annualExpenses / 12)} → ${compact(less / 12)} a month, in today's rupees`,
    patch: { annualExpenses: less },
  });

  return candidates
    .map((c) => ({ ...c, delta: successRate({ ...p, ...c.patch }, runs) - base }))
    .sort((a, b) => b.delta - a.delta);
}

export interface Stress {
  id: string;
  label: string;
  detail: string;
  success: number;
}

/** Named bad-luck scenarios, each re-simulated against the same futures. */
export function stressTests(p: ProfileInputs, runs = 500): Stress[] {
  const cases: { id: string; label: string; detail: string; patch: ProfileInputs; crash?: { atAge: number; fall: number } }[] = [
    {
      id: "crash",
      label: "Markets fall 35% the year you retire",
      detail: "The worst timing there is: a deep fall just as withdrawals begin",
      patch: p,
      crash: { atAge: Math.max(p.retirementAge, p.currentAge), fall: 0.35 },
    },
    {
      id: "inflation",
      label: "Inflation runs hot",
      detail: `${p.inflation + 2}% a year for life instead of ${p.inflation}%`,
      patch: { ...p, inflation: p.inflation + 2 },
    },
    {
      id: "returns",
      label: "Returns disappoint",
      detail: "2 points lower every year, before and after retirement",
      patch: {
        ...p,
        preRetirementReturn: p.preRetirementReturn - 2,
        postRetirementReturn: p.postRetirementReturn - 2,
      },
    },
    {
      id: "longevity",
      label: "You live to 95",
      detail: `${Math.max(0, 95 - p.lifeExpectancy)} more years of spending to fund`,
      patch: { ...p, lifeExpectancy: Math.max(95, p.lifeExpectancy) },
    },
  ];
  if (p.retirementAge > p.currentAge && p.monthlyInvestment > 0) {
    cases.push({
      id: "pause",
      label: "You stop investing today",
      detail: "No further monthly investments, ever",
      patch: { ...p, monthlyInvestment: 0 },
    });
  }
  return cases.map((c) => ({
    id: c.id,
    label: c.label,
    detail: c.detail,
    success: successRate(c.patch, runs, c.crash),
  }));
}

/** FIRE number: years of spending the corpus must hold at a withdrawal rate. */
export function fireNumber(annualSpend: number, withdrawalRate: number) {
  return annualSpend / (withdrawalRate / 100);
}

function compact(v: number): string {
  const a = Math.abs(v);
  if (a >= 1e7) return `₹${(v / 1e7).toFixed(2)} Cr`;
  if (a >= 1e5) return `₹${(v / 1e5).toFixed(1)} L`;
  return `₹${Math.round(v).toLocaleString("en-IN")}`;
}
