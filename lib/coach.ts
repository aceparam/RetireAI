import { ProfileInputs } from "./types";
import { SAFE_THRESHOLD, Simulation, equityShare, freedomAge, investable, levers, netWorth, simulate, sipToBeSafe, successRate } from "./engine";
import { formatINR } from "./format";

export const STARTERS = [
  "Can I retire at 50?",
  "Am I saving enough?",
  "What if inflation is 8%?",
  "What should I do first?",
];

const today = (v: number, sim: Simulation, i: number) => formatINR(v / sim.deflator[i]);

/** The plan in numbers: grounding for the Claude-backed coach. */
export function coachContext(p: ProfileInputs, sim: Simulation): Record<string, unknown> {
  const at = sim.bands[sim.retireIndex];
  const d = sim.deflator[sim.retireIndex];
  return {
    name: p.name || undefined,
    currentAge: p.currentAge,
    retirementAge: p.retirementAge,
    lifeExpectancy: p.lifeExpectancy,
    monthlySpendingToday: Math.round(p.annualExpenses / 12),
    monthlyInvestment: p.monthlyInvestment,
    yearlyStepUpPct: p.sipStepUp,
    inflationPct: p.inflation,
    returnWhileWorkingPct: p.preRetirementReturn,
    returnInRetirementPct: p.postRetirementReturn,
    netWorth: Math.round(netWorth(p)),
    spendableSavings: Math.round(investable(p.assets)),
    equitySharePct: Math.round(equityShare(p.assets)),
    chanceMoneyLastsPct: Math.round(sim.success),
    safeThresholdPct: SAFE_THRESHOLD,
    earliestSafeRetirementAge: freedomAge(p),
    savingsAtRetirementTodaysRupees: { cautious: Math.round(at.p10 / d), middle: Math.round(at.p50 / d), lucky: Math.round(at.p90 / d) },
    extraMonthlyInvestmentToBeSafe: sipToBeSafe(p),
    biggestLevers: levers(p).slice(0, 3).map((l) => `${l.label}: +${Math.round(l.delta)} points`),
    goals: p.goals.filter((g) => g.type !== "emergency").map((g) => ({ name: g.name, year: g.targetYear, costToday: g.targetAmount })),
    retirementIncomePerMonth: p.incomeSources.reduce((s, i) => s + i.monthlyAmount, 0),
  };
}

/** Offline answers, computed from the same simulation the charts use. */
export function localAnswer(question: string, p: ProfileInputs, sim: Simulation): string {
  const q = question.toLowerCase();
  const base = Math.round(sim.success);

  const age = q.match(/retire\D{0,12}(\d{2})/);
  if (age) {
    const target = parseInt(age[1], 10);
    if (target <= p.currentAge) return `You are already ${p.currentAge}. Try an age after that.`;
    const s = simulate({ ...p, retirementAge: target });
    const i = s.retireIndex;
    const ok = s.success >= SAFE_THRESHOLD;
    return `${ok ? "Yes." : s.success >= 60 ? "Possibly." : "Not on the current plan."} Retiring at ${target} holds up in ${Math.round(s.success)} of 100 simulated futures. In the middle outcome you would have ${today(s.bands[i].p50, s, i)} at ${target}, in today's rupees.${ok ? "" : ` ${needed({ ...p, retirementAge: target })}`}`;
  }

  const infl = q.match(/(\d+(?:\.\d+)?)\s*%/);
  if (q.includes("inflation") && infl) {
    const rate = parseFloat(infl[1]);
    const s = successRate({ ...p, inflation: rate }, 500);
    return `At ${rate}% inflation your plan survives ${Math.round(s)} of 100 futures, against ${base} at ${p.inflation}%. ${s < SAFE_THRESHOLD ? needed({ ...p, inflation: rate }) : "It still clears the safe mark."}`;
  }

  if (/debt|bond|safer|equity|risk|allocation/.test(q)) {
    const eq = Math.round(equityShare(p.assets));
    const guide = Math.max(20, Math.min(80, 100 - p.currentAge));
    const yrs = p.retirementAge - p.currentAge;
    return `${eq}% of your spendable money is in equity; a common guide for age ${p.currentAge} is about ${guide}%. ${yrs <= 7 ? `With ${yrs} years to go, shifting gradually toward debt protects you from a crash just as withdrawals begin — try the retirement-year crash in the Stress lab.` : `With ${yrs} years to go you have time to ride out falls, so equity is still doing useful work.`}`;
  }

  if (/enough|on track|how am i|ready/.test(q)) {
    return `Your plan to retire at ${p.retirementAge} survives ${base} of 100 simulated futures. ${base >= SAFE_THRESHOLD ? `That clears the ${SAFE_THRESHOLD} mark, so yes.` : needed(p)}`;
  }

  const top = levers(p).filter((l) => l.delta >= 1).slice(0, 3);
  if (top.length === 0) {
    const f = freedomAge(p);
    return `Your plan already survives ${base} of 100 futures.${f !== null && f < p.retirementAge ? ` You could retire as early as ${f}.` : ""} The most useful thing now is to test it in the Stress lab.`;
  }
  return `Your plan survives ${base} of 100 futures. The changes that help most:\n${top.map((l) => `- ${l.label} (+${Math.round(l.delta)} points)`).join("\n")}`;
}

function needed(p: ProfileInputs): string {
  const sip = sipToBeSafe(p);
  const f = freedomAge(p);
  const parts: string[] = [];
  if (sip) parts.push(`investing ${formatINR(sip)} more a month`);
  if (f !== null && f > p.retirementAge) parts.push(`retiring at ${f}`);
  return parts.length ? `To reach ${SAFE_THRESHOLD}, either of these works: ${parts.join(", or ")}.` : `It falls short of the ${SAFE_THRESHOLD} mark.`;
}
