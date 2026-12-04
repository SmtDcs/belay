import Link from "next/link";

export function HeroSection() {
  return (
    <section className="relative flex min-h-[78dvh] items-center overflow-x-clip py-12 md:min-h-[80dvh] md:py-16">
      {/* Decorative faint health factor curve */}
      <svg
        viewBox="0 0 1200 520"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.34]"
      >
        <defs>
          <linearGradient id="hero-hf-line" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#34d399" stopOpacity="0.5" />
            <stop offset="48%" stopColor="#fbbf24" stopOpacity="0.95" />
            <stop offset="62%" stopColor="#fbbf24" stopOpacity="1" />
            <stop offset="100%" stopColor="#34d399" stopOpacity="0.6" />
          </linearGradient>
        </defs>
        <line
          x1="0"
          y1="320"
          x2="1200"
          y2="320"
          stroke="#fbbf24"
          strokeOpacity="0.34"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
        <line
          x1="0"
          y1="400"
          x2="1200"
          y2="400"
          stroke="#f43f5e"
          strokeOpacity="0.34"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
        <polyline
          fill="none"
          stroke="url(#hero-hf-line)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          points="0,145 180,152 330,190 470,245 585,326 640,342 710,270 840,188 1020,160 1200,152"
        />
      </svg>

      <div className="relative mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="max-w-3xl space-y-6">
          <p className="font-mono text-xs font-medium uppercase tracking-wider text-rose-400">
            AAVE V3 · AVALANCHE
          </p>

          <h1 className="text-4xl font-semibold tracking-tight text-zinc-50 sm:text-6xl sm:leading-[1.06]">
            Keep your Aave position open.
          </h1>

          <p className="max-w-2xl text-base leading-relaxed text-zinc-300 sm:text-lg">
            When your health factor drops, a keeper repays part of your debt for
            0.5–2% instead of Aave&apos;s 5% liquidation penalty.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/app"
              className="inline-flex items-center justify-center rounded-lg bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500 motion-reduce:transition-none"
            >
              Open app
            </Link>
            <a
              href="#film"
              className="inline-flex items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900/90 px-5 py-2.5 text-sm font-medium text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-400 motion-reduce:transition-none"
            >
              See how it works ↓
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
