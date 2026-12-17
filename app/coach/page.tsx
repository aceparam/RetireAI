"use client";

import * as React from "react";
import { Send } from "lucide-react";
import { usePlanner } from "@/lib/store";
import { simulate } from "@/lib/engine";
import { STARTERS, coachContext, localAnswer } from "@/lib/coach";
import { useAuth } from "@/lib/auth";
import { api } from "@/lib/api";
import { Button, Card, TextInput } from "@/components/ui";
import { cn } from "@/lib/utils";

interface Turn {
  role: "user" | "coach";
  text: string;
}

export default function CoachPage() {
  const profile = usePlanner((s) => s.profile);
  const token = useAuth((s) => s.token);
  const sim = React.useMemo(() => simulate(profile), [profile]);
  const [live, setLive] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [input, setInput] = React.useState("");
  const [turns, setTurns] = React.useState<Turn[]>([]);
  const end = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!token) return setLive(false);
    let on = true;
    api.coachStatus().then((s) => on && setLive(s.available)).catch(() => on && setLive(false));
    return () => {
      on = false;
    };
  }, [token]);

  React.useEffect(() => {
    if (turns.length) end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns, busy]);

  const ask = async (text: string) => {
    const q = text.trim();
    if (!q || busy) return;
    setInput("");
    const history = turns.slice(-8);
    setTurns((t) => [...t, { role: "user", text: q }]);
    let answer: string;
    if (live) {
      setBusy(true);
      try {
        answer = (await api.coach(q, coachContext(profile, sim), history)).answer;
      } catch {
        answer = localAnswer(q, profile, sim);
      }
      setBusy(false);
    } else {
      answer = localAnswer(q, profile, sim);
    }
    setTurns((t) => [...t, { role: "coach", text: answer }]);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <header>
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Ask about your plan</h1>
        <p className="mt-2 text-muted">
          {live
            ? "Answered by Claude, using the numbers from your own simulation."
            : "Answers are worked out on your device from your own simulation."}
        </p>
      </header>

      {turns.length === 0 && (
        <div className="flex flex-wrap gap-2">
          {STARTERS.map((s) => (
            <button key={s} onClick={() => ask(s)} className="rounded-full border bg-surface px-4 py-2 text-sm hover:bg-sunken">
              {s}
            </button>
          ))}
        </div>
      )}

      {turns.length > 0 && (
        <div className="space-y-3">
          {turns.map((t, i) => (
            <div key={i} className={cn("flex", t.role === "user" && "justify-end")}>
              {t.role === "user" ? (
                <p className="max-w-[85%] rounded-2xl rounded-br-md bg-accent px-4 py-2.5 text-sm text-white">{t.text}</p>
              ) : (
                <Card className="max-w-[92%] whitespace-pre-line rounded-2xl rounded-bl-md px-4 py-3 text-sm leading-relaxed">{t.text}</Card>
              )}
            </div>
          ))}
          {busy && <p className="text-sm text-muted">Thinking it through…</p>}
          <div ref={end} />
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(input);
        }}
        className="sticky bottom-20 flex gap-2 rounded-card border bg-surface p-2 sm:bottom-4"
      >
        <TextInput value={input} onChange={(e) => setInput(e.target.value)} placeholder="Can I retire at 55?" aria-label="Your question" className="border-0" disabled={busy} />
        <Button variant="primary" type="submit" disabled={busy || !input.trim()} aria-label="Send">
          <Send className="h-4 w-4" />
        </Button>
      </form>

      <p className="text-xs text-muted">A planning aid, not financial advice.</p>
    </div>
  );
}
