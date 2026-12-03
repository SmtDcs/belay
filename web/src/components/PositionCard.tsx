"use client";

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

export function PositionCard() {
  const { address, isConnected } = useConnection();

  const {
    data: accountData,
    isLoading: isLoadingPosition,
    isError: isPositionError,
  } = useReadContract({
    address: fujiConfig.pool,
    abi: aavePoolAbi,
    functionName: "getUserAccountData",
    args: address ? [address] : undefined,
    chainId: fujiConfig.chainId,
    query: {
      enabled: Boolean(address),
    },
  });

  const { data: aWavaxBalance } = useReadContract({
    address: fujiConfig.aWavax,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    chainId: fujiConfig.chainId,
    query: {
      enabled: Boolean(address),
    },
  });

  const totalCollateralBase = accountData?.[0] ?? 0n;
  const totalDebtBase = accountData?.[1] ?? 0n;
  const currentLiqThreshold = accountData?.[3] ?? 0n;
  const healthFactor = accountData?.[5] ?? 0n;

  const hasPosition = totalCollateralBase > 0n || totalDebtBase > 0n;
  const hfTone = getHealthFactorTone(healthFactor);

  return (
    <section className="flex flex-col justify-between rounded-2xl border border-zinc-800/90 bg-zinc-900/50 p-5 sm:p-6">
      <div>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-zinc-100">
              My position
            </h2>
            <p className="text-xs text-zinc-400">
              Live Aave V3 Pool account metrics on Fuji
            </p>
          </div>
          <a
            href="https://app.aave.com"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg border border-zinc-700/80 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-600 hover:bg-zinc-800"
          >
            Open app.aave.com ↗
          </a>
        </div>

        {!isConnected || !address ? (
          <div className="mt-5 rounded-xl border border-dashed border-zinc-800 bg-zinc-950/60 p-5 text-center">
            <p className="text-sm text-zinc-300">
              Connect Core or MetaMask to inspect your Aave V3 Fuji position.
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Need a position? Supply WAVAX and borrow USDC on{" "}
              <a
                href="https://app.aave.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-zinc-300 underline decoration-zinc-600 underline-offset-2 hover:text-white"
              >
                app.aave.com
              </a>{" "}
              (Testnet mode → Avalanche Fuji).
            </p>
          </div>
        ) : isLoadingPosition ? (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-20 animate-pulse rounded-xl border border-zinc-800 bg-zinc-950/60"
              />
            ))}
          </div>
        ) : isPositionError ? (
          <div className="mt-5 rounded-xl border border-rose-500/30 bg-rose-950/20 p-4 text-xs text-rose-300">
            Could not load Aave V3 account data from Fuji RPC.
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3.5">
                <p className="text-xs text-zinc-400">Collateral (USD)</p>
                <p className="mt-1 font-mono text-lg font-semibold text-zinc-100">
                  {formatUsdBase(totalCollateralBase)}
                </p>
                {aWavaxBalance !== undefined && (
                  <p className="mt-0.5 font-mono text-[11px] text-zinc-500">
                    {formatTokenAmount(aWavaxBalance, 18, 4)} aWAVAX
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3.5">
                <p className="text-xs text-zinc-400">Debt (USD)</p>
                <p className="mt-1 font-mono text-lg font-semibold text-zinc-100">
                  {formatUsdBase(totalDebtBase)}
                </p>
                <p className="mt-0.5 text-[11px] text-zinc-500">
                  Circle USDC reserve
                </p>
              </div>

              <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3.5">
                <p className="text-xs text-zinc-400">Health factor</p>
                <p
                  className={`mt-1 font-mono text-lg font-semibold ${
                    hasPosition ? getHealthToneClasses(hfTone) : "text-zinc-400"
                  }`}
                >
                  {hasPosition ? formatHealthFactor(healthFactor) : "—"}
                </p>
                <p className="mt-0.5 text-[11px] text-zinc-500">
                  {totalDebtBase === 0n && totalCollateralBase > 0n
                    ? "No active debt"
                    : "Green ≥ 1.5 · Amber 1.2–1.5 · Red < 1.2"}
                </p>
              </div>

              <div className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3.5">
                <p className="text-xs text-zinc-400">Liquidation threshold</p>
                <p className="mt-1 font-mono text-lg font-semibold text-zinc-100">
                  {hasPosition ? formatBpsPercent(currentLiqThreshold) : "—"}
                </p>
                <p className="mt-0.5 text-[11px] text-zinc-500">
                  Aave liquidation penalty: 5%
                </p>
              </div>
            </div>

            {!hasPosition && (
              <p className="rounded-lg border border-zinc-800 bg-zinc-950/50 px-3 py-2 text-xs text-zinc-400">
                No collateral or debt found for this address on Aave V3 Fuji.
                Open a WAVAX collateral / USDC debt position on{" "}
                <a
                  href="https://app.aave.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-zinc-200 underline decoration-zinc-600 underline-offset-2 hover:text-white"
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
