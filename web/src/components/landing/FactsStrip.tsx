const CONTRACT_URL =
  "https://testnet.snowtrace.io/address/0x28a8e7c3a02649dc466fea66c1b6f755b417f6b4";

export function FactsStrip() {
  return (
    <section className="border-t border-zinc-800/70 py-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-800 sm:grid-cols-3 lg:grid-cols-6">
          <div className="bg-[#090c12] p-4">
            <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
              CONTRACT
            </p>
            <p className="mt-1.5 font-mono text-xs text-zinc-200">
              <a
                href={CONTRACT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-zinc-700 underline-offset-2 transition hover:text-white"
              >
                0x28a8…f6b4
              </a>{" "}
              <span className="text-emerald-400">verified</span>
            </p>
          </div>

          <div className="bg-[#090c12] p-4">
            <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
              NETWORK
            </p>
            <p className="mt-1.5 font-mono text-xs text-zinc-200">
              Avalanche Fuji
            </p>
          </div>

          <div className="bg-[#090c12] p-4">
            <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
              PROTOCOL
            </p>
            <p className="mt-1.5 font-mono text-xs text-zinc-200">Aave V3</p>
          </div>

          <div className="bg-[#090c12] p-4">
            <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
              REWARD
            </p>
            <p className="mt-1.5 font-mono text-xs tabular-nums text-zinc-200">
              0.5–2%
            </p>
          </div>

          <div className="bg-[#090c12] p-4">
            <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
              FEE
            </p>
            <p className="mt-1.5 font-mono text-xs tabular-nums text-zinc-200">
              10% of reward
            </p>
          </div>

          <div className="bg-[#090c12] p-4">
            <p className="font-mono text-[11px] uppercase tracking-wider text-zinc-400">
              LIMITS
            </p>
            <p className="mt-1.5 font-mono text-xs text-zinc-200">
              WAVAX/USDC, no e-mode, testnet
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
