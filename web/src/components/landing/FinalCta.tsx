import Link from "next/link";

export function FinalCta() {
  return (
    <section className="border-t border-zinc-800/70 py-20 sm:py-24">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
        <h2 className="text-3xl font-semibold tracking-tight text-zinc-50 sm:text-4xl">
          Try it on Fuji.
        </h2>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/app"
            className="inline-flex items-center justify-center rounded-lg bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500 motion-reduce:transition-none"
          >
            Open app
          </Link>
          <a
            href="https://github.com/SmtDcs/rescuebid"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900/90 px-5 py-2.5 text-sm font-medium text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-400 motion-reduce:transition-none"
          >
            GitHub
          </a>
        </div>
      </div>
    </section>
  );
}
