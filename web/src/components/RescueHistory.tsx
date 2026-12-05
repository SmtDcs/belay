"use client";

import { useMemo, useState } from "react";
import {
  formatBpsPercent,
  formatHealthFactor,
  formatTokenAmount,
  getAddressUrl,
  getHealthFactorTone,
  getHealthToneClasses,
  getTxUrl,
  shortenAddress,
} from "@/lib/format";
import { isBelayDeployed } from "@/config/abis";
import { DEMO_BORROWER, DEMO_FLASH_RESCUE_TX } from "@/config/demo";
import type { RescuedEventEntry } from "@/lib/logs";

type HistoryFilter = "all" | "flash" | "standard";

export function RescueHistory({
  rescues,
  isLoading,
  logsError,
}: {
  rescues: RescuedEventEntry[];
  isLoading: boolean;
  logsError?: Error | null;
}) {
  const [filter, setFilter] = useState<HistoryFilter>("all");

  const flashSpotlight =
    rescues.find((entry) => Boolean(entry.flash)) ??
    rescues.find(
      (entry) =>
        entry.transactionHash.toLowerCase() ===
        DEMO_FLASH_RESCUE_TX.toLowerCase(),
    );

  const flashCount = useMemo(
    () => rescues.filter((entry) => Boolean(entry.flash)).length,
    [rescues],
  );
  const standardCount = rescues.length - flashCount;

  const filteredRescues = useMemo(() => {
    if (filter === "flash") return rescues.filter((entry) => Boolean(entry.flash));
    if (filter === "standard") return rescues.filter((entry) => !entry.flash);
    return rescues;
  }, [rescues, filter]);

  return (
    <div className="space-y-4">
      {/* Featured Live Zero-Capital Proof Card */}
      {isBelayDeployed && (
        <section className="rounded-xl border border-[#e5e5e5] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e41613]/30 bg-[#e41613]/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.04em] text-[#e41613]">
                Flash Rescue · $0 Capital
              </span>
              <span className="font-mono text-[11px] text-[#6e6e6e]">
                Aave V3 FlashLoan → Belay → LFJ V2.2
              </span>
            </div>
            {flashSpotlight && (
              <a
                href={getTxUrl(flashSpotlight.transactionHash)}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 text-xs font-medium text-[#2b2b2b] underline decoration-[#d5d5d5] underline-offset-4 transition-colors hover:text-[#e41613] hover:decoration-[#e41613]"
              >
                View transaction ↗
              </a>
            )}
          </div>

          {isLoading ? (
            <div className="mt-4 h-20 animate-pulse rounded-lg border border-[#ececec] bg-[#fafafa]" />
          ) : logsError ? (
            <div className="mt-4 rounded-lg border border-[#e41613]/30 bg-[#e41613]/10 p-3.5 text-xs text-[#e41613]">
              Unable to load live FlashRescue telemetry from Fuji RPC:{" "}
              {logsError.message}
            </div>
          ) : flashSpotlight ? (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg border border-[#ececec] bg-[#fafafa] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#6e6e6e]">
                  Debt Repaid
                </p>
                <p className="mt-1.5 font-mono text-lg font-medium text-[#2b2b2b] tabular-nums">
                  {formatTokenAmount(flashSpotlight.repaid, 6, 2)} USDC
                </p>
                <p className="mt-1 text-[11px] text-[#6e6e6e]">
                  $0 upfront keeper USDC
                </p>
              </div>

              <div className="rounded-lg border border-[#ececec] bg-[#fafafa] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#6e6e6e]">
                  Health Factor
                </p>
                <p className="mt-1.5 font-mono text-lg font-medium text-[#2b2b2b] tabular-nums">
                  {formatHealthFactor(flashSpotlight.hfBefore)} →{" "}
                  <span className="text-emerald-700">
                    {formatHealthFactor(flashSpotlight.hfAfter)}
                  </span>
                </p>
                <p className="mt-1 text-[11px] text-[#6e6e6e]">
                  Position stayed open
                </p>
              </div>

              <div className="rounded-lg border border-[#ececec] bg-[#fafafa] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#6e6e6e]">
                  Rescue Bonus
                </p>
                <p className="mt-1.5 font-mono text-lg font-medium text-[#e41613] tabular-nums">
                  {formatBpsPercent(flashSpotlight.bonusBps)}
                </p>
                <p className="mt-1 text-[11px] text-[#6e6e6e]">
                  vs 5% Fuji · 9% mainnet
                </p>
              </div>

              <div className="rounded-lg border border-[#ececec] bg-[#fafafa] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#6e6e6e]">
                  Net Keeper Profit
                </p>
                <p className="mt-1.5 font-mono text-lg font-medium text-emerald-700 tabular-nums">
                  {flashSpotlight.flash
                    ? `+${formatTokenAmount(flashSpotlight.flash.profit, 6, 4)} USDC`
                    : "See Tx ↗"}
                </p>
                <p className="mt-1 text-[11px] text-[#6e6e6e]">
                  After flash &amp; LFJ fees
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-lg border border-dashed border-[#dcdcdc] bg-[#fafafa] p-4 text-xs text-[#6e6e6e]">
              No FlashRescue execution indexed in the scanned block window yet.
            </div>
          )}
        </section>
      )}

      {/* On-Chain Rescue Ledger Card */}
      <section
        id="history"
        className="scroll-mt-24 rounded-xl border border-[#e5e5e5] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold tracking-[-0.02em] text-[#2b2b2b]">
              On-Chain Rescue Ledger
            </h2>
            <p className="mt-0.5 text-xs text-[#6e6e6e]">
              Verified on-chain rescues on Avalanche Fuji.
            </p>
          </div>

          {isBelayDeployed && rescues.length > 0 && (
            <div className="inline-flex items-center gap-1 rounded-lg bg-[#f4f4f5] p-1 text-xs">
              {(
                [
                  { id: "all", label: "All", count: rescues.length },
                  { id: "flash", label: "Flash ($0)", count: flashCount },
                  { id: "standard", label: "Standard", count: standardCount },
                ] as const
              ).map((item) => {
                const active = filter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFilter(item.id)}
                    className={`rounded-md px-2.5 py-1 font-medium transition-all ${
                      active
                        ? "bg-white text-[#2b2b2b] shadow-xs"
                        : "text-[#6e6e6e] hover:text-[#2b2b2b]"
                    }`}
                  >
                    {item.label}{" "}
                    <span className="font-mono text-[10px] text-[#8a8a8a]">
                      {item.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {!isBelayDeployed ? (
          <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
            Protection contract is not configured for this network yet.
          </div>
        ) : isLoading ? (
          <div className="mt-4 space-y-2">
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="h-12 animate-pulse rounded-lg border border-[#ececec] bg-[#fafafa]"
              />
            ))}
          </div>
        ) : logsError ? (
          <div className="mt-4 rounded-lg border border-[#e41613]/30 bg-[#e41613]/10 p-4 text-xs text-[#e41613]">
            Failed to load rescue events: {logsError.message}
          </div>
        ) : filteredRescues.length === 0 ? (
          <div className="mt-4 rounded-lg border border-dashed border-[#dcdcdc] bg-[#fafafa] p-6 text-center text-xs text-[#6e6e6e]">
            No rescues match this filter yet.
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#e5e5e5] text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6e6e6e]">
                  <th className="py-2.5 pr-4">Borrower</th>
                  <th className="py-2.5 px-3">Keeper</th>
                  <th className="py-2.5 px-3">Repaid</th>
                  <th className="py-2.5 px-3">Collateral Out</th>
                  <th className="py-2.5 px-3">Bonus</th>
                  <th className="py-2.5 px-3">HF Before → After</th>
                  <th className="py-2.5 pl-3 text-right">Tx</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ececec]">
                {filteredRescues.map((entry) => {
                  const beforeTone = getHealthFactorTone(entry.hfBefore);
                  const afterTone = getHealthFactorTone(entry.hfAfter);
                  const isDemo =
                    entry.user.toLowerCase() === DEMO_BORROWER.toLowerCase();

                  return (
                    <tr
                      key={`${entry.transactionHash}-${entry.logIndex}`}
                      className="hover:bg-[#fafafa]"
                    >
                      <td className="py-3.5 pr-4 font-mono whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <a
                            href={getAddressUrl(entry.user)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 whitespace-nowrap text-[#2b2b2b] underline decoration-[#d5d5d5] underline-offset-2 hover:decoration-[#e41613]"
                          >
                            {shortenAddress(entry.user)} ↗
                          </a>
                          {isDemo && (
                            <span className="inline-flex items-center rounded-full border border-[#e5e5e5] bg-[#fafafa] px-2 py-0.5 font-sans text-[10px] font-semibold uppercase tracking-[0.04em] text-[#6e6e6e]">
                              Demo
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 font-mono whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <a
                            href={getAddressUrl(
                              entry.flash ? entry.flash.keeper : entry.keeper,
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 whitespace-nowrap text-[#2b2b2b] underline decoration-[#d5d5d5] underline-offset-2 hover:decoration-[#e41613]"
                          >
                            {shortenAddress(
                              entry.flash ? entry.flash.keeper : entry.keeper,
                            )}{" "}
                            ↗
                          </a>
                          {entry.flash && (
                            <span className="inline-flex items-center rounded-full bg-[#2b2b2b] px-2 py-0.5 font-sans text-[10px] font-semibold uppercase tracking-[0.04em] text-white">
                              Flash · $0 Cap
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 font-mono whitespace-nowrap text-[#2b2b2b]">
                        {formatTokenAmount(entry.repaid, 6, 2)} USDC
                      </td>
                      <td className="py-3.5 px-3 font-mono whitespace-nowrap text-[#2b2b2b]">
                        <div>
                          {formatTokenAmount(entry.keeperCollateralOut, 18, 4)}{" "}
                          aWAVAX
                        </div>
                        {entry.flash && (
                          <div className="mt-0.5 text-[11px] text-emerald-700">
                            +{formatTokenAmount(entry.flash.profit, 6, 4)} USDC
                            net profit
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-3 font-mono font-medium whitespace-nowrap text-[#e41613]">
                        {formatBpsPercent(entry.bonusBps)}
                      </td>
                      <td className="py-3.5 px-3 font-mono whitespace-nowrap">
                        <span className={getHealthToneClasses(beforeTone)}>
                          {formatHealthFactor(entry.hfBefore)}
                        </span>
                        <span className="mx-1.5 text-[#6e6e6e]">→</span>
                        <span className={getHealthToneClasses(afterTone)}>
                          {formatHealthFactor(entry.hfAfter)}
                        </span>
                      </td>
                      <td className="py-3.5 pl-3 text-right font-mono whitespace-nowrap">
                        <a
                          href={getTxUrl(entry.transactionHash)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 whitespace-nowrap text-[#2b2b2b] underline decoration-[#d5d5d5] underline-offset-2 hover:decoration-[#e41613]"
                        >
                          {shortenAddress(entry.transactionHash)} ↗
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
