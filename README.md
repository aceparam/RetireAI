# RetireAI

Your whole financial life on one line: when you can stop working, and how sure that is.

[![Open in CodeSandbox](https://img.shields.io/badge/Open%20in-CodeSandbox-151515?logo=codesandbox&logoColor=white)](https://codesandbox.io/p/github/aceparam/RetireAI/claude/retirement-planning-app-k1sKa)

## What it does

- **Lifeline** — one chart from today to the end of the plan. A cone of 500 simulated futures shows where your savings could go. Drag the retirement marker, or touch any age to read it. The headline says plainly whether the plan works, and the earliest age that does.
- **What moves the needle** — each realistic change (invest more, step up yearly, work two more years, spend less) is tried against the same futures and ranked by what it does to your odds. One tap applies it.
- **Money** — what you own, what you owe, big goals ahead and income after retirement. Goals are paid out of your savings in the year they fall due, so their real cost to retirement shows up on the lifeline.
- **Stress lab** — odds for every retirement age, bad-luck scenarios (a 35% fall the year you retire, hot inflation, weak returns, living to 95), FIRE numbers, and snapshots to save a plan before experimenting.
- **Tax** — old versus new regime for a salaried individual (FY 2025-26 slabs), with deductions and equity long-term gains.
- **Coach** — ask questions in plain language. Answers are computed on the device from the same simulation; with the optional backend and an Anthropic key they come from Claude, grounded in your numbers.

The app works fully offline: the plan is kept in the browser.

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
```

`npm run build` makes a production build; `npm run typecheck` checks types.

## How the numbers work

Everything comes from one year-by-year loop in [`lib/engine.ts`](./lib/engine.ts):

- Working years add your monthly investment (growing by the yearly step-up). Retired years withdraw inflation-adjusted spending, less any pension or rent.
- Goals leave the corpus in their year. Property counts toward net worth but is not treated as spendable.
- Each simulated future draws lognormal yearly returns around your expected return, with volatility taken from your asset mix (lower once retired).
- The same 500 random futures are reused for every comparison, so "+12 points" reflects the change you made rather than different luck.
- A retirement age is called safe when the money lasts in at least 85% of futures.

It is a planning aid with simplified assumptions (no taxes on withdrawals, no correlation model between assets), not financial advice.

## Optional backend

[`server/`](./server) is a NestJS + PostgreSQL API with Google sign-in, plan sync across devices and the Claude-backed coach. Set `NEXT_PUBLIC_API_URL` (see `.env.local.example`) to turn it on; see [`server/README.md`](./server/README.md) for setup.

## Layout

```
app/            pages: / (lifeline), /money, /lab, /tax, /coach
components/     lifeline chart, bars, setup sheet, shell, UI primitives
lib/engine.ts   simulation and every question asked of it
lib/tax.ts      Indian income-tax rules
lib/coach.ts    offline coach and the context sent to Claude
lib/store.ts    the plan, persisted in the browser
server/         optional API
```
