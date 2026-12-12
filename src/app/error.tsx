"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function Error({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled route error:", error);
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-paper px-6 text-center text-ink">
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.24em] text-accent2">500 // Runtime Fault</p>
      <h1 className="font-display text-5xl md:text-7xl tracking-tight mb-6">Something Went Wrong</h1>
      <p className="max-w-md text-sm text-muted mb-10">
        An unexpected error occurred while rendering this view.
      </p>
      <div className="flex flex-wrap items-center justify-center gap-4">
        <button
          type="button"
          onClick={reset}
          className="border border-line bg-ink px-6 py-3 text-xs font-bold uppercase tracking-[0.2em] text-paper transition-colors hover:bg-accent hover:text-ink"
        >
          Try Again
        </button>
        <Link
          href="/"
          className="border border-line px-6 py-3 text-xs font-bold uppercase tracking-[0.2em] text-ink transition-colors hover:border-accent hover:text-accent"
        >
          Return Home
        </Link>
      </div>
    </main>
  );
}
