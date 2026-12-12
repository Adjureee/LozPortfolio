import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-paper px-6 text-center text-ink">
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.24em] text-accent">404 // Signal Lost</p>
      <h1 className="font-display text-6xl md:text-8xl tracking-tight mb-6">Page Not Found</h1>
      <p className="max-w-md text-sm text-muted mb-10">
        The route you requested does not exist or has been moved.
      </p>
      <Link
        href="/"
        className="border border-line bg-ink px-6 py-3 text-xs font-bold uppercase tracking-[0.2em] text-paper transition-colors hover:bg-accent hover:text-ink"
      >
        Return Home
      </Link>
    </main>
  );
}
