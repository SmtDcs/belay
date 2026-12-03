"use client";

import { useReadContract } from "wagmi";
import { aaveOracleAbi, fujiConfig, isRescueBidDeployed } from "@/config/abis";
import { formatUsdBase } from "@/lib/format";

export function HeroStrip() {
  const { data: wavaxPrice } = useReadContract({
    address: fujiConfig.oracle,
    abi: aaveOracleAbi,
    functionName: "getAssetPrice",
    args: [fujiConfig.wavax],
    chainId: fujiConfig.chainId,
  });

  return (
    <section className="rounded-2xl border border-zinc-800/90 bg-gradient-to-br from-zinc-900/90 via-[#0d1017] to-[#120b10] p-5 sm:p-6">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-rose-400">
            Pre-liquidation protection · Aave V3 on Avalanche
          </p>
          <h1 className="text-lg font-medium leading-snug text-zinc-100 sm:text-xl">
            Aave liquidations cost borrowers a 5% penalty. DeFi Saver-style
            protection does not exist on Avalanche.
          </h1>
          {!isRescueBidDeployed && (
            <p className="inline-flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-950/30 px-3 py-1.5 text-xs text-amber-200">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              RescueBid contract is not deployed yet (`rescueBid` in{" "}
              <code className="font-mono">src/config/fuji.json</code> is{" "}
              <code className="font-mono">0x0000…0000</code>). Aave V3 position
              and oracle reads remain live on Fuji.
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:shrink-0">
          <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 px-3.5 py-2.5">
            <p className="text-[11px] uppercase tracking-wider text-zinc-400">
              Keeper bonus range
            </p>
            <p className="mt-1 font-mono text-base font-semibold text-emerald-400">
              0.5–2%
            </p>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 px-3.5 py-2.5">
            <p className="text-[11px] uppercase tracking-wider text-zinc-400">
              Aave liquidation bonus
            </p>
            <p className="mt-1 font-mono text-base font-semibold text-rose-400">
              5%
            </p>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 px-3.5 py-2.5">
            <p className="text-[11px] uppercase tracking-wider text-zinc-400">
              Live Fuji feed
              {wavaxPrice !== undefined
                ? ` · AVAX ${formatUsdBase(wavaxPrice)}`
                : ""}
            </p>
            <p className="mt-1 text-xs font-medium text-zinc-200">
              Nothing mocked: live Aave V3, Chainlink and Circle USDC on Fuji
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
