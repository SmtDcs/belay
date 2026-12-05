"use client";

import { formatUnits, type Address } from "viem";
import { useConnection, useReadContract } from "wagmi";
import {
  aavePoolAbi,
  erc20Abi,
  fujiConfig,
  isBelayDeployed,
  belayAbi,
} from "@/config/abis";
import {
  formatBpsPercent,
  formatBpsRatio,
  formatHealthFactor,
  formatTokenAmount,
  formatUsdBase,
  getHealthFactorTone,
  getHealthToneClasses,
} from "@/lib/format";

const SCALE_MIN = 0.85;
const SCALE_MAX = 2.2;

function toScalePercent(value: number): number {
  const clamped = Math.min(SCALE_MAX, Math.max(SCALE_MIN, value));
  return ((clamped - SCALE_MIN) / (SCALE_MAX - SCALE_MIN)) * 100;
}

export function PositionCard({
  viewAddress,
  onEnablePreview,
  draftTriggerHF,
  draftTargetHF,
}: {
  viewAddress?: Address;
  onEnablePreview?: () => void;
  draftTriggerHF?: number;
  draftTargetHF?: number;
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

  const { data: currentRule } = useReadContract({
    address: fujiConfig.belay,
    abi: belayAbi,
    functionName: "getRule",
    args: readAddress ? [readAddress] : undefined,
    chainId: fujiConfig.chainId,
    query: {
      enabled: isBelayDeployed && Boolean(readAddress),
    },
  });

  const { data: currentAllowance } = useReadContract({
    address: fujiConfig.aWavax,
    abi: erc20Abi,
    functionName: "allowance",
    args: readAddress ? [readAddress, fujiConfig.belay] : undefined,
    chainId: fujiConfig.chainId,
    query: {
      enabled: isBelayDeployed && Boolean(readAddress),
    },
  });

  const totalCollateralBase = accountData?.[0] ?? 0n;
  const totalDebtBase = accountData?.[1] ?? 0n;
  const currentLiqThreshold = accountData?.[3] ?? 0n;
  const healthFactor = accountData?.[5] ?? 0n;

  const hasPosition = totalCollateralBase > 0n || totalDebtBase > 0n;
  const hfTone = getHealthFactorTone(healthFactor);

  const hfNumericRaw = Number(formatUnits(healthFactor, 18));
  const hfNumeric =
    hasPosition && Number.isFinite(hfNumericRaw) && hfNumericRaw < 100
      ? hfNumericRaw
      : null;

  const activeTrigger = currentRule?.active
    ? Number(currentRule.triggerHFBps) / 10000
    : undefined;
  const activeTarget = currentRule?.active
    ? Number(currentRule.targetHFBps) / 10000
    : undefined;

  const effectiveTrigger =
    draftTriggerHF !== undefined &&
    Number.isFinite(draftTriggerHF) &&
    draftTriggerHF > 1
      ? draftTriggerHF
      : (activeTrigger ?? 1.2);

  const effectiveTarget =
    draftTargetHF !== undefined &&
    Number.isFinite(draftTargetHF) &&
    draftTargetHF > effectiveTrigger
      ? draftTargetHF
      : (activeTarget ?? 1.45);

  const liqPct = toScalePercent(1.0);
  const triggerPct = toScalePercent(effectiveTrigger);
  const targetPct = toScalePercent(effectiveTarget);
  const currentPct = hfNumeric !== null ? toScalePercent(hfNumeric) : null;

  const isRescuableZone =
    hfNumeric !== null && hfNumeric < effectiveTrigger && hfNumeric >= 0.88;

  const statusPill = !hasPosition
    ? {
        label: "No debt",
        classes: "border-[#e5e5e5] bg-[#fafafa] text-[#6e6e6e]",
      }
    : isRescuableZone
      ? {
          label: "In rescue zone",
          classes: "border-[#e41613]/30 bg-[#e41613]/10 text-[#e41613]",
        }
      : hfNumeric !== null && hfNumeric < effectiveTrigger + 0.08
        ? {
            label: "Near trigger",
            classes: "border-amber-300 bg-amber-50 text-amber-800",
          }
        : {
            label: "Safe",
            classes: "border-emerald-300/70 bg-emerald-50 text-emerald-800",
          };

  return (
    <section className="rounded-xl border border-[#e5e5e5] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold tracking-[-0.02em] text-[#2b2b2b]">
              Aave V3 Position
            </h2>
            {Boolean(readAddress) && isBelayDeployed && (
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                  currentRule?.active
                    ? "border-emerald-300/80 bg-emerald-50 text-emerald-800"
                    : "border-[#e5e5e5] bg-[#fafafa] text-[#6e6e6e]"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    currentRule?.active ? "bg-emerald-600" : "bg-[#9a9a9a]"
                  }`}
                />
                {currentRule?.active ? "Protected" : "Unprotected"}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-[#6e6e6e]">
            WAVAX collateral · USDC debt
          </p>
        </div>

        <a
          href="https://app.aave.com"
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 rounded-lg border border-[#e5e5e5] bg-[#fafafa] px-2.5 py-1.5 text-xs font-medium text-[#2b2b2b] transition-colors hover:border-[#2b2b2b] hover:bg-white"
        >
          Aave ↗
        </a>
      </div>

      {!readAddress ? (
        <div className="mt-5 rounded-lg border border-dashed border-[#dcdcdc] bg-[#fafafa] p-6 text-center">
          <p className="text-sm font-medium text-[#2b2b2b]">
            Connect Core or MetaMask to inspect your Aave V3 position.
          </p>
          <p className="mt-1.5 text-xs text-[#6e6e6e]">
            Need a test position? Supply WAVAX and borrow USDC on{" "}
            <a
              href="https://app.aave.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#2b2b2b] underline decoration-[#d5d5d5] underline-offset-2 hover:decoration-[#e41613]"
            >
              app.aave.com
            </a>{" "}
            (Fuji testnet).
          </p>
          {onEnablePreview && (
            <button
              type="button"
              onClick={onEnablePreview}
              className="mt-4 rounded-lg bg-[#2b2b2b] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1a1a1a]"
            >
              Inspect live Fuji position
            </button>
          )}
        </div>
      ) : isLoadingPosition ? (
        <div className="mt-5 space-y-3">
          <div className="h-28 animate-pulse rounded-lg border border-[#ececec] bg-[#fafafa]" />
          <div className="grid grid-cols-2 gap-3">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-20 animate-pulse rounded-lg border border-[#ececec] bg-[#fafafa]"
              />
            ))}
          </div>
        </div>
      ) : isPositionError ? (
        <div className="mt-5 rounded-lg border border-[#e41613]/40 bg-[#e41613]/5 p-4 text-xs text-[#e41613]">
          Could not load Aave V3 account data from Fuji RPC.
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          {/* Health factor hero & safety spectrum gauge */}
          <div className="rounded-xl border border-[#ececec] bg-[#fafafa] p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6e6e6e]">
                  Health Factor
                </p>
                <p
                  className={`mt-1 font-serif text-4xl leading-none tracking-[-0.02em] tabular-nums sm:text-5xl ${
                    hasPosition ? getHealthToneClasses(hfTone) : "text-[#6e6e6e]"
                  }`}
                >
                  {hasPosition ? formatHealthFactor(healthFactor) : "—"}
                </p>
              </div>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusPill.classes}`}
              >
                {statusPill.label}
              </span>
            </div>

            {/* Horizontal Safety Spectrum Bar */}
            <div className="mt-4">
              <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[#e5e5e5]">
                {/* Liquidation zone (< 1.00) */}
                <div
                  className="absolute inset-y-0 left-0 bg-[#e41613]/75"
                  style={{ width: `${liqPct}%` }}
                />
                {/* Belay rescue zone (1.00 -> trigger) */}
                <div
                  className="absolute inset-y-0 bg-amber-400/80"
                  style={{
                    left: `${liqPct}%`,
                    width: `${Math.max(0, triggerPct - liqPct)}%`,
                  }}
                />
                {/* Safe zone (> trigger) */}
                <div
                  className="absolute inset-y-0 right-0 bg-emerald-500/75"
                  style={{ left: `${triggerPct}%` }}
                />
              </div>

              {/* Overlay markers */}
              <div className="relative h-5">
                {/* 1.00 tick */}
                <div
                  className="absolute -top-3 flex -translate-x-1/2 flex-col items-center"
                  style={{ left: `${liqPct}%` }}
                >
                  <span className="h-3.5 w-0.5 bg-[#e41613]" />
                  <span className="mt-0.5 font-mono text-[10px] text-[#e41613]">
                    1.00
                  </span>
                </div>

                {/* Trigger tick */}
                <div
                  className="absolute -top-3 flex -translate-x-1/2 flex-col items-center"
                  style={{ left: `${triggerPct}%` }}
                >
                  <span className="h-3.5 w-0.5 bg-[#2b2b2b]/50" />
                  {triggerPct - liqPct > 7 && (
                    <span className="mt-0.5 font-mono text-[10px] text-[#555555]">
                      {effectiveTrigger.toFixed(2)}
                    </span>
                  )}
                </div>

                {/* Target tick */}
                {targetPct - triggerPct > 7 && (
                  <div
                    className="absolute -top-3 flex -translate-x-1/2 flex-col items-center"
                    style={{ left: `${targetPct}%` }}
                  >
                    <span className="h-3.5 w-0.5 border-l border-dashed border-emerald-700" />
                    <span className="mt-0.5 font-mono text-[10px] text-emerald-700">
                      {effectiveTarget.toFixed(2)}
                    </span>
                  </div>
                )}

                {/* Current HF dot */}
                {currentPct !== null && (
                  <div
                    className="absolute -top-[14px] -translate-x-1/2"
                    style={{ left: `${currentPct}%` }}
                    title={`Current HF: ${formatHealthFactor(healthFactor)}`}
                  >
                    <span className="block h-3.5 w-3.5 rounded-full border-2 border-white bg-[#2b2b2b] shadow-sm" />
                  </div>
                )}
              </div>

              <div className="mt-1 flex items-center justify-between text-[11px] text-[#6e6e6e]">
                <span>Liq. &lt;1.00</span>
                <span>Trigger {effectiveTrigger.toFixed(2)}</span>
                <span>Target {effectiveTarget.toFixed(2)}</span>
              </div>
            </div>
          </div>

          {/* 2x2 Position Stats */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-[#ececec] bg-[#fafafa] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#6e6e6e]">
                Collateral
              </p>
              <p className="mt-1.5 font-serif text-2xl leading-none tracking-[-0.02em] text-[#2b2b2b] tabular-nums">
                {formatUsdBase(totalCollateralBase)}
              </p>
              <p className="mt-1.5 font-mono text-[11px] text-[#6e6e6e]">
                {aWavaxBalance !== undefined
                  ? `${formatTokenAmount(aWavaxBalance, 18, 4)} aWAVAX`
                  : "WAVAX reserve"}
              </p>
            </div>

            <div className="rounded-lg border border-[#ececec] bg-[#fafafa] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#6e6e6e]">
                Debt
              </p>
              <p className="mt-1.5 font-serif text-2xl leading-none tracking-[-0.02em] text-[#2b2b2b] tabular-nums">
                {formatUsdBase(totalDebtBase)}
              </p>
              <p className="mt-1.5 text-[11px] text-[#6e6e6e]">Circle USDC</p>
            </div>

            <div className="rounded-lg border border-[#ececec] bg-[#fafafa] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#6e6e6e]">
                Liq. Threshold
              </p>
              <p className="mt-1.5 font-serif text-2xl leading-none tracking-[-0.02em] text-[#2b2b2b] tabular-nums">
                {hasPosition ? formatBpsPercent(currentLiqThreshold) : "—"}
              </p>
              <p className="mt-1.5 text-[11px] text-[#6e6e6e]">
                Liq. penalty: 5% Fuji · 9% Mainnet
              </p>
            </div>

            <div className="rounded-lg border border-[#ececec] bg-[#fafafa] p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#6e6e6e]">
                aWAVAX Cap
              </p>
              <p className="mt-1.5 font-mono text-lg leading-tight font-medium text-[#2b2b2b] tabular-nums">
                {currentAllowance !== undefined && currentAllowance > 0n
                  ? formatTokenAmount(currentAllowance, 18, 4)
                  : "0"}
              </p>
              <p className="mt-1 text-[11px] text-[#6e6e6e]">
                {currentAllowance !== undefined && currentAllowance > 0n
                  ? "Limited allowance"
                  : "Not approved yet"}
              </p>
            </div>
          </div>

          {currentRule?.active && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-950">
              <span className="font-semibold">Active on-chain rule:</span>{" "}
              <span className="font-mono">
                {formatBpsRatio(currentRule.triggerHFBps)} →{" "}
                {formatBpsRatio(currentRule.targetHFBps)}
              </span>{" "}
              · Bonus{" "}
              <span className="font-mono">
                {formatBpsPercent(currentRule.minBonusBps)}–
                {formatBpsPercent(currentRule.maxBonusBps)}
              </span>{" "}
              · Max seize{" "}
              <span className="font-mono">
                {formatTokenAmount(currentRule.maxSeizePerRescue, 18, 4)} aWAVAX
              </span>
            </div>
          )}

          {!hasPosition && (
            <p className="rounded-lg border border-[#e5e5e5] bg-[#fafafa] px-3.5 py-2.5 text-xs text-[#6e6e6e]">
              No collateral or debt found for this address on Aave V3 Fuji. Open
              a WAVAX collateral / USDC debt position on{" "}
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
    </section>
  );
}
