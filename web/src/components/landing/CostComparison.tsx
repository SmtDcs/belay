export function CostComparison() {
  return (
    <section className="border-t border-zinc-800/70 py-14 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-6 sm:p-8">
          <p className="font-mono text-xs uppercase tracking-wider text-zinc-400">
            On $1,000 of repaid debt
          </p>

          <div className="mt-5 grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-8">
            <div className="border-zinc-800 sm:border-r sm:pr-8">
              <p className="font-mono text-4xl font-semibold tracking-tight tabular-nums text-rose-400 sm:text-5xl">
                $50
              </p>
              <p className="mt-2 text-sm text-zinc-300">
                Aave liquidation · 5%
              </p>
            </div>

            <div>
              <p className="font-mono text-4xl font-semibold tracking-tight tabular-nums text-emerald-400 sm:text-5xl">
                $5–20
              </p>
              <p className="mt-2 text-sm text-zinc-300">
                RescueBid rescue · 0.5–2%
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
