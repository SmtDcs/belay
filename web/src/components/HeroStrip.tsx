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
    <section className="border border-[#d5d5d5] bg-[#f7f7f7]">
      <div className="grid grid-cols-2 divide-x divide-y divide-[#d5d5d5] sm:grid-cols-4 sm:divide-y-0">
        <div className="p-4 sm:p-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#6e6e6e]">
            Protected market
          </p>
          <p className="mt-2 font-mono text-sm font-medium text-[#2b2b2b]">
            WAVAX / USDC
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#6e6e6e]">
            AVAX / USD
          </p>
          <p className="mt-1.5 font-serif text-2xl leading-none tracking-[-0.02em] text-[#2b2b2b] tabular-nums">
            {wavaxPrice !== undefined ? formatUsdBase(wavaxPrice) : "—"}
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#6e6e6e]">
            Rescue cost
          </p>
          <p className="mt-1.5 font-serif text-2xl leading-none tracking-[-0.02em] text-[#e41613] tabular-nums">
            0.5–2%{" "}
            <span className="mt-1 block font-sans text-[11px] font-normal tracking-normal text-[#6e6e6e] sm:mt-0 sm:inline">
              vs 5% Aave liquidation
            </span>
          </p>
        </div>

        <div className="p-4 sm:p-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#6e6e6e]">
            Contract
          </p>
          <p className="mt-2 font-mono text-sm font-medium text-[#2b2b2b]">
            {isRescueBidDeployed ? (
              <a
                href={getAddressUrl(fujiConfig.rescueBid)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 whitespace-nowrap underline decoration-[#d5d5d5] underline-offset-4 transition-colors hover:decoration-[#e41613]"
              >
                {shortenAddress(fujiConfig.rescueBid)} ↗
              </a>
            ) : (
              <span className="text-amber-800">Not deployed</span>
            )}
          </p>
        </div>
      </div>

      {!isRescueBidDeployed && (
        <p className="border-t border-[#d5d5d5] bg-amber-50 px-4 py-2 text-xs text-amber-900">
          Protection contract is not configured for this network yet. Aave V3
          position and oracle reads remain live on Fuji.
        </p>
      )}
    </section>
  );
}
