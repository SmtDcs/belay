"use client";

import type { Address } from "viem";
import { useConnection, useReadContract } from "wagmi";
import { aavePoolAbi, erc20Abi, fujiConfig } from "@/config/abis";
import {
  formatBpsPercent,
  formatHealthFactor,
  formatTokenAmount,
  formatUsdBase,
  getHealthFactorTone,
  getHealthToneClasses,
} from "@/lib/format";

export function PositionCard({
  viewAddress,
  onEnablePreview,
}: {
  viewAddress?: Address;
  onEnablePreview?: () => void;
}) {
  const { address } = useConnection();
  const readAddress = viewAddress ?? address;

  const {
    data: accountData,
    isLoading: isLoadingPosition,
    isError: isPositionError,
  } = useReadContract({
    address: fujiConfig.pool,
    abi: aavePoolAbi,
    functionName: "getUserAccountData",
    args: readAddress ? [readAddress] : undefined,
    chainId: fujiConfig.chainId,
    query: {
      enabled: Boolean(readAddress),
    },
  });

  const { data: aWavaxBalance } = useReadContract({
    address: fujiConfig.aWavax,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: readAddress ? [readAddress] : undefined,
    chainId: fujiConfig.chainId,
    query: {
      enabled: Boolean(readAddress),
    },
  });

  const totalCollateralBase = accountData?.[0] ?? 0n;
  const totalDebtBase = accountData?.[1] ?? 0n;
  const currentLiqThreshold = accountData?.[3] ?? 0n;
  const healthFactor = accountData?.[5] ?? 0n;

  const hasPosition = totalCollateralBase > 0n || totalDebtBase > 0n;
  const hfTone = getHealthFactorTone(healthFactor);

  return (
    <section className="flex flex-col justify-between border border-[#d5d5d5] bg-white p-5 sm:p-6">
      <div>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-medium tracking-[-0.02em] text-[#2b2b2b]">
              Your Aave position
            </h2>
            <p className="text-xs text-[#6e6e6e]">Aave V3 · Avalanche Fuji</p>
          </div>
          <a
            href="https://app.aave.com"
            target="_blank"
            rel="noopener noreferrer"
            className="border border-[#d5d5d5] bg-[#f7f7f7] px-3 py-1.5 text-xs font-medium text-[#2b2b2b] transition-colors hover:border-[#2b2b2b] hover:bg-white"
          >
            Open app.aave.com ↗
          </a>
        </div>

        {!readAddress ? (
          <div className="mt-5 border border-dashed border-[#d5d5d5] bg-[#f7f7f7] p-6 text-center">
            <p className="text-sm font-medium text-[#2b2b2b]">
              Connect Core or MetaMask to inspect your Aave V3 Fuji position.
            </p>
            <p className="mt-1.5 text-xs text-[#6e6e6e]">
              Need a position? Supply WAVAX and borrow USDC on{" "}
              <a
                href="https://app.aave.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#2b2b2b] underline decoration-[#d5d5d5] underline-offset-2 hover:decoration-[#e41613]"
              >
                app.aave.com
              </a>{" "}
              (Testnet mode → Avalanche Fuji).
            </p>
            {onEnablePreview && (
              <button
                type="button"
                onClick={onEnablePreview}
                className="mt-4 bg-[#2b2b2b] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1a1a1a]"
              >
                Preview demo borrower
              </button>
            )}
          </div>
        ) : isLoadingPosition ? (
          <div className="mt-5 grid grid-cols-2 gap-3">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-24 animate-pulse border border-[#d5d5d5] bg-[#f7f7f7]"
              />
            ))}
          </div>
        ) : isPositionError ? (
          <div className="mt-5 border border-[#e41613]/40 bg-[#e41613]/5 p-4 text-xs text-[#e41613]">
            Could not load Aave V3 account data from Fuji RPC.
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="border border-[#d5d5d5] bg-[#f7f7f7] p-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#6e6e6e]">
                  Collateral (USD)
                </p>
                <p className="mt-2 font-serif text-3xl leading-none tracking-[-0.02em] text-[#2b2b2b] tabular-nums">
                  {formatUsdBase(totalCollateralBase)}
                </p>
                {aWavaxBalance !== undefined && (
                  <p className="mt-1.5 font-mono text-[11px] text-[#6e6e6e]">
                    {formatTokenAmount(aWavaxBalance, 18, 4)} aWAVAX
                  </p>
                )}
              </div>

              <div className="border border-[#d5d5d5] bg-[#f7f7f7] p-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#6e6e6e]">
                  Debt (USD)
                </p>
                <p className="mt-2 font-serif text-3xl leading-none tracking-[-0.02em] text-[#2b2b2b] tabular-nums">
                  {formatUsdBase(totalDebtBase)}
                </p>
                <p className="mt-1.5 text-[11px] text-[#6e6e6e]">
                  Circle USDC reserve
                </p>
              </div>

              <div className="border border-[#d5d5d5] bg-[#f7f7f7] p-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#6e6e6e]">
                  Health factor
                </p>
                <p
                  className={`mt-2 font-serif text-3xl leading-none tracking-[-0.02em] tabular-nums ${
                    hasPosition ? getHealthToneClasses(hfTone) : "text-[#6e6e6e]"
                  }`}
                >
                  {hasPosition ? formatHealthFactor(healthFactor) : "—"}
                </p>
                <p className="mt-1.5 text-[11px] text-[#6e6e6e]">
                  {totalDebtBase === 0n && totalCollateralBase > 0n
                    ? "No active debt · Below 1.00 Aave liquidates you."
                    : "Below 1.00 Aave liquidates you."}
                </p>
              </div>

              <div className="border border-[#d5d5d5] bg-[#f7f7f7] p-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#6e6e6e]">
                  Liquidation threshold
                </p>
                <p className="mt-2 font-serif text-3xl leading-none tracking-[-0.02em] text-[#2b2b2b] tabular-nums">
                  {hasPosition ? formatBpsPercent(currentLiqThreshold) : "—"}
                </p>
                <p className="mt-1.5 text-[11px] text-[#6e6e6e]">
                  Aave liquidation penalty: 5%
                </p>
              </div>
            </div>

            {!hasPosition && (
              <p className="border border-[#d5d5d5] bg-[#f7f7f7] px-3.5 py-2.5 text-xs text-[#6e6e6e]">
                No collateral or debt found for this address on Aave V3 Fuji.
                Open a WAVAX collateral / USDC debt position on{" "}
                <a
                  href="https://app.aave.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#2b2b2b] underline decoration-[#d5d5d5] underline-offset-2 hover:decoration-[#e41613]"
                >
                  app.aave.com
                </a>
                .
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
