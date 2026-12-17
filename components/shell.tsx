"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, FlaskConical, MessageCircle, Moon, Receipt, Sun, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";
import { SyncProvider } from "./sync-provider";
import { AuthButton } from "./auth-button";

const TABS = [
  { href: "/", label: "Lifeline", icon: Activity },
  { href: "/money", label: "Money", icon: Wallet },
  { href: "/lab", label: "Stress lab", icon: FlaskConical },
  { href: "/tax", label: "Tax", icon: Receipt },
  { href: "/coach", label: "Coach", icon: MessageCircle },
];

function ThemeToggle() {
  const [dark, setDark] = React.useState(false);
  React.useEffect(() => setDark(document.documentElement.dataset.theme === "dark"), []);
  const flip = () => {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("retireai-theme", next);
    } catch {}
    setDark(!dark);
  };
  return (
    <button onClick={flip} aria-label={dark ? "Use light theme" : "Use dark theme"} className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-sunken hover:text-ink">
      {dark ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
    </button>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // The plan lives in localStorage, so render only once it has been read.
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => setReady(true), []);

  return (
    <div className="min-h-screen pb-20 sm:pb-0">
      <SyncProvider />
      <header className="no-print sticky top-0 z-30 border-b bg-page">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-4 px-4">
          <Link href="/" className="font-display text-xl font-semibold tracking-tight">
            Retire<span className="text-accent">AI</span>
          </Link>
          <nav className="ml-4 hidden gap-1 sm:flex" aria-label="Sections">
            {TABS.map((t) => (
              <Link
                key={t.href}
                href={t.href}
                aria-current={pathname === t.href ? "page" : undefined}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-sm font-medium",
                  pathname === t.href ? "bg-accent-wash text-accent-ink" : "text-muted hover:text-ink",
                )}
              >
                {t.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            {ready && <AuthButton />}
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-5 sm:py-8">{ready ? children : <div className="h-[60vh]" />}</main>

      <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t bg-surface pb-[env(safe-area-inset-bottom)] sm:hidden" aria-label="Sections">
        <div className="grid grid-cols-5">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = pathname === t.href;
            return (
              <Link
                key={t.href}
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={cn("flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium", active ? "text-accent-ink" : "text-muted")}
              >
                <Icon className="h-5 w-5" aria-hidden />
                {t.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
