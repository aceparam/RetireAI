"use client";

import * as React from "react";
import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth";

function Callback() {
  const router = useRouter();
  const params = useSearchParams();
  const setToken = useAuth((s) => s.setToken);
  const token = params.get("token");

  React.useEffect(() => {
    if (token) setToken(token);
    const t = setTimeout(() => router.replace("/"), token ? 600 : 1800);
    return () => clearTimeout(t);
  }, [token, router, setToken]);

  return <p className="py-24 text-center text-muted">{token ? "Signed in. Syncing your plan…" : "Sign-in did not complete. Taking you back…"}</p>;
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={null}>
      <Callback />
    </Suspense>
  );
}
