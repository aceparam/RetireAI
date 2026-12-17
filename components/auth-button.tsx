"use client";

import * as React from "react";
import { LogOut } from "lucide-react";
import { useAuth, isAuthEnabled } from "@/lib/auth";
import { api } from "@/lib/api";
import { Button } from "./ui";

/** Sign-in is optional: it only appears when an API is configured. */
export function AuthButton() {
  const { token, user, logout } = useAuth();
  if (!isAuthEnabled) return null;
  if (!token) {
    return (
      <a href={api.loginUrl()}>
        <Button size="sm">Sign in</Button>
      </a>
    );
  }
  return (
    <div className="flex items-center gap-1">
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent-wash text-xs font-semibold text-accent-ink" title={user?.email ?? "Signed in"}>
        {(user?.name ?? user?.email ?? "U").charAt(0).toUpperCase()}
      </span>
      <Button variant="ghost" size="sm" onClick={logout} aria-label="Sign out">
        <LogOut className="h-4 w-4" />
      </Button>
    </div>
  );
}
