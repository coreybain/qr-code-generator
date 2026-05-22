"use client";

import { ConvexProvider, ConvexReactClient } from "convex/react";
import { ReactNode, useMemo } from "react";

export function ConvexClientProvider({ children }: { children: ReactNode }) {
  const convex = useMemo(() => {
    const url = process.env.NEXT_PUBLIC_CONVEX_URL;

    if (!url) {
      return null;
    }

    return new ConvexReactClient(url);
  }, []);

  if (!convex) {
    return (
      <div className="min-h-screen bg-[#eef2f5] px-6 py-10 text-slate-950">
        <div className="mx-auto max-w-2xl rounded-lg border border-white/70 bg-white/60 p-8 shadow-2xl shadow-slate-900/10 backdrop-blur-2xl">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">
            Setup needed
          </p>
          <h1 className="mt-4 text-4xl font-semibold">Convex is not connected</h1>
          <p className="mt-4 text-lg leading-7">
            Add <code>NEXT_PUBLIC_CONVEX_URL</code> to your local environment,
            then run <code>bunx convex dev</code> and restart the Next.js dev
            server.
          </p>
        </div>
      </div>
    );
  }

  return <ConvexProvider client={convex}>{children}</ConvexProvider>;
}
