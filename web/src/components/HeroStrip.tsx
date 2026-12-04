"use client";

import { useReadContract } from "wagmi";
import { aaveOracleAbi, fujiConfig, isRescueBidDeployed } from "@/config/abis";
import { formatUsdBase, getAddressUrl, shortenAddress } from "@/lib/format";

export function HeroStrip() {
  const { data: wavaxPrice } = useReadContract({
    address: fujiConfig.oracle,
    abi: aaveOracleAbi,
    functionName: "getAssetPrice",
    args: [fujiConfig.wavax],
    chainId: fujiConfig.chainId,
  });

  return (
    <section className="rounded-2xl border border-zinc-800/90 bg-zinc-900/50 p-4 sm:p-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 px-3.5 py-2.5">
          <p className="text-[11px] uppercase tracking-wider text-zinc-400">
            Market
          </p>
          <p className="mt-1 font-mono text-sm font-semibold text-zinc-100">
            WAVAX / USDC
          </p>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 px-3.5 py-2.5">
          <p className="text-[11px] uppercase tracking-wider text-zinc-400">
            AVAX / USD
          </p>
          <p className="mt-1 font-mono text-sm font-semibold text-zinc-100">
            {wavaxPrice !== undefined ? formatUsdBase(wavaxPrice) : "—"}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 px-3.5 py-2.5">
          <p className="text-[11px] uppercase tracking-wider text-zinc-400">
            Keeper bonus
          </p>
          <p className="mt-1 font-mono text-sm font-semibold text-emerald-400">
            0.5–2%{" "}
            <span className="text-[11px] font-normal text-zinc-400">
              vs 5% Aave liquidation
            </span>
          </p>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-950/70 px-3.5 py-2.5">
          <p className="text-[11px] uppercase tracking-wider text-zinc-400">
            Contract
          </p>
          <p className="mt-1 font-mono text-sm font-semibold text-zinc-100">
            {isRescueBidDeployed ? (
              <a
                href={getAddressUrl(fujiConfig.rescueBid)}
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-zinc-700 underline-offset-2 transition hover:text-white"
              >
                {shortenAddress(fujiConfig.rescueBid)} ↗
              </a>
            ) : (
              <span className="text-amber-300">Not deployed</span>
            )}
          </p>
        </div>
      </div>

      {!isRescueBidDeployed && (
        <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-950/30 px-3 py-1.5 text-xs text-amber-200">
          Protection contract is not configured for this network yet. Aave V3
          position and oracle reads remain live on Fuji.
        </p>
      )}
    </section>
  );
}
