"use client";

import { useDeferredValue, useMemo } from "react";
import { usePlanner } from "./store";
import { freedomAge, levers, simulate, sipToBeSafe } from "./engine";

/** The live plan and its simulation. Heavy questions lag a frame behind the sliders. */
export function usePlan() {
  const profile = usePlanner((s) => s.profile);
  const sim = useMemo(() => simulate(profile), [profile]);
  const settled = useDeferredValue(profile);
  const insight = useMemo(
    () => ({
      freedom: freedomAge(settled),
      levers: levers(settled),
      extraSip: sipToBeSafe(settled),
    }),
    [settled],
  );
  return { profile, sim, ...insight };
}

export type Verdict = { tone: "good" | "warn" | "critical"; label: string };

export function verdictFor(success: number): Verdict {
  if (success >= 85) return { tone: "good", label: "On track" };
  if (success >= 60) return { tone: "warn", label: "Close" };
  return { tone: "critical", label: "Off track" };
}
