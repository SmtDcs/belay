"use client";

import { useReadContract } from "wagmi";
import {
  aaveOracleAbi,
  fujiConfig,
  isFlashRescueDeployed,
  isRescueBidDeployed,
} from "@/config/abis";
import { DEMO_BORROWER } from "@/config/demo";
import { formatUsdBase, getAddressUrl, shortenAddress } from "@/lib/format";

export function HeroStrip({
  previewing,
  isConnected,
  onTogglePreview,
}: {
  previewing: boolean;
  isConnected: boolean;
  onTogglePreview: (next: boolean) => void;
}) {
  const { data: wavaxPrice } = useReadContract({
    address: fujiConfig.oracle,
    abi: aaveOracleAbi,
    functionName: "getAssetPrice",
    args: [fujiConfig.wavax],
    chainId: fujiConfig.chainId,
  });

  return (
    <div className="space-y-3">
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e5e5e5] bg-white px-4 py-2.5 text-xs shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#2b2b2b]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#e41613]" />
            Aave V3 · WAVAX / USDC
          </span>

          <span className="hidden h-3.5 w-px bg-[#e5e5e5] sm:inline-block" />

          <span className="text-[#6e6e6e]">
            AVAX{" "}
            <span className="font-mono font-medium text-[#2b2b2b] tabular-nums">
              {wavaxPrice !== undefined ? formatUsdBase(wavaxPrice) : "—"}
            </span>
          </span>

          <span className="hidden h-3.5 w-px bg-[#e5e5e5] sm:inline-block" />

          <span className="text-[#6e6e6e]">
            Rescue{" "}
            <span className="font-mono font-medium text-[#e41613]">
              0.5–2%
            </span>{" "}
            <span className="text-[#8a8a8a]">vs 5–9% Liq.</span>
          </span>

          {isRescueBidDeployed && (
            <>
              <span className="hidden h-3.5 w-px bg-[#e5e5e5] sm:inline-block" />
              <div className="hidden items-center gap-2.5 sm:flex">
                <a
                  href={getAddressUrl(fujiConfig.rescueBid)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-[11px] text-[#555555] underline decoration-[#dcdcdc] underline-offset-4 transition-colors hover:text-[#2b2b2b] hover:decoration-[#e41613]"
                >
                  RescueBid ↗
                </a>
                {isFlashRescueDeployed && (
                  <a
                    href={getAddressUrl(fujiConfig.flashRescue)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-[11px] text-[#555555] underline decoration-[#dcdcdc] underline-offset-4 transition-colors hover:text-[#2b2b2b] hover:decoration-[#e41613]"
                  >
                    FlashRescue ↗
                  </a>
                )}
              </div>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          {previewing ? (
            <div className="inline-flex items-center gap-2 rounded-lg border border-[#e5e5e5] bg-[#fafafa] py-1 pr-1.5 pl-2.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
              <span className="text-[11px] font-medium text-[#2b2b2b]">
                Demo Preview ·{" "}
                <span className="font-mono text-[#6e6e6e]">
                  {shortenAddress(DEMO_BORROWER)}
                </span>
              </span>
              <button
                type="button"
                onClick={() => onTogglePreview(false)}
                className="rounded-md border border-[#e5e5e5] bg-white px-2 py-0.5 text-[11px] font-medium text-[#555555] transition-colors hover:border-[#2b2b2b] hover:text-[#2b2b2b]"
              >
                Exit
              </button>
            </div>
          ) : !isConnected ? (
            <button
              type="button"
              onClick={() => onTogglePreview(true)}
              className="rounded-lg border border-[#dcdcdc] bg-[#fafafa] px-3 py-1 text-[11px] font-medium text-[#2b2b2b] transition-colors hover:border-[#2b2b2b] hover:bg-white"
            >
              Preview Demo Borrower
            </button>
          ) : (
            <a
              href="https://app.aave.com"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-[#e5e5e5] bg-[#fafafa] px-3 py-1 text-[11px] font-medium text-[#2b2b2b] transition-colors hover:border-[#2b2b2b] hover:bg-white"
            >
              Manage on Aave ↗
            </a>
          )}
        </div>
      </section>

      {!isRescueBidDeployed && (
        <p className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-900">
          Protection contract is not configured for this network yet. Aave V3
          position and oracle reads remain live on Fuji.
        </p>
      )}
    </div>
  );
}
