"use client";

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
import { isRescueBidDeployed } from "@/config/abis";
import { DEMO_BORROWER, DEMO_FLASH_RESCUE_TX, DEMO_RESCUE_TX } from "@/config/demo";
import type { RescuedEventEntry } from "@/lib/logs";

export function RescueHistory({
  rescues,
  isLoading,
}: {
  rescues: RescuedEventEntry[];
  isLoading: boolean;
}) {
  const demoFlash = rescues.find(
    (entry) =>
      entry.transactionHash.toLowerCase() === DEMO_FLASH_RESCUE_TX.toLowerCase(),
  );
  const demoRescue =
    demoFlash ??
    rescues.find(
      (entry) =>
        entry.transactionHash.toLowerCase() === DEMO_RESCUE_TX.toLowerCase(),
    );

  const spotlight = demoRescue
    ? {
        repaid: formatTokenAmount(demoRescue.repaid, 6, 2),
        bonus: formatBpsPercent(demoRescue.bonusBps),
        hfBefore: formatHealthFactor(demoRescue.hfBefore),
        hfAfter: formatHealthFactor(demoRescue.hfAfter),
        txHash: demoRescue.transactionHash,
        flashProfit: demoRescue.flash
          ? formatTokenAmount(demoRescue.flash.profit, 6, 4)
          : undefined,
      }
    : {
        repaid: "0.39",
        bonus: "1.33%",
        hfBefore: "1.09",
        hfAfter: "1.45",
        txHash: DEMO_FLASH_RESCUE_TX,
        flashProfit: "0.0029",
      };

  return (
    <section
      id="history"
      className="scroll-mt-24 border border-[#d5d5d5] bg-white p-5 sm:p-6"
    >
      <div>
        <h2 className="text-base font-medium tracking-[-0.02em] text-[#2b2b2b]">
          Rescue history
        </h2>
        <p className="text-xs text-[#6e6e6e]">
          Every rescue executed through Belay, read straight from the
          contract&apos;s events.
        </p>
      </div>

      {isRescueBidDeployed && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border border-[#d5d5d5] bg-[#f7f7f7] p-3.5 text-xs">
          <p className="text-[#2b2b2b]">
            <span className="font-bold uppercase tracking-[0.04em] text-[#e41613]">
              Live example
            </span>{" "}
            · A keeper{" "}
            {spotlight.flashProfit ? "with $0 USDC " : ""}
            repaid{" "}
            <span className="font-mono font-medium">
              {spotlight.repaid} USDC
            </span>{" "}
            of debt and took a{" "}
            <span className="font-mono font-medium">{spotlight.bonus}</span>{" "}
            bonus{spotlight.flashProfit ? (
              <>
                {" "}
                (net profit{" "}
                <span className="font-mono font-medium text-emerald-700">
                  +{spotlight.flashProfit} USDC
                </span>{" "}
                via Aave flash loan + LFJ V2.2)
              </>
            ) : null}
            . Health factor went from{" "}
            <span className="font-mono font-medium">{spotlight.hfBefore}</span>{" "}
            to{" "}
            <span className="font-mono font-medium">{spotlight.hfAfter}</span>.
            Under Aave&apos;s liquidation the same borrower would have paid a 5%
            penalty.
          </p>
          <a
            href={getTxUrl(spotlight.txHash)}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 font-medium text-[#2b2b2b] underline decoration-[#d5d5d5] underline-offset-4 transition-colors hover:decoration-[#e41613]"
          >
            View transaction ↗
          </a>
        </div>
      )}

      {!isRescueBidDeployed ? (
        <div className="mt-4 border border-amber-400 bg-amber-50 p-4 text-xs text-amber-900">
          Protection contract is not configured for this network yet.
        </div>
      ) : isLoading ? (
        <div className="mt-4 space-y-2">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="h-12 animate-pulse border border-[#d5d5d5] bg-[#f7f7f7]"
            />
          ))}
        </div>
      ) : rescues.length === 0 ? (
        <div className="mt-4 border border-dashed border-[#d5d5d5] bg-[#f7f7f7] p-6 text-center text-xs text-[#6e6e6e]">
          No rescues yet. A rescue appears here the moment a keeper executes
          one.
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#d5d5d5] text-[11px] font-bold uppercase tracking-[0.04em] text-[#6e6e6e]">
                <th className="py-2.5 pr-4 font-bold">User</th>
                <th className="py-2.5 px-3 font-bold">Keeper</th>
                <th className="py-2.5 px-3 font-bold">Repaid (USDC)</th>
                <th className="py-2.5 px-3 font-bold">
                  Keeper Got (aWAVAX)
                </th>
                <th className="py-2.5 px-3 font-bold">Bonus</th>
                <th className="py-2.5 px-3 font-bold">HF Before → After</th>
                <th className="py-2.5 pl-3 text-right font-bold">Tx</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#d5d5d5]">
              {rescues.map((entry) => {
                const beforeTone = getHealthFactorTone(entry.hfBefore);
                const afterTone = getHealthFactorTone(entry.hfAfter);
                const isDemo =
                  entry.user.toLowerCase() === DEMO_BORROWER.toLowerCase();

                return (
                  <tr
                    key={`${entry.transactionHash}-${entry.logIndex}`}
                    className="hover:bg-[#f7f7f7]"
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
                          <span className="inline-flex items-center border border-[#d5d5d5] bg-[#f7f7f7] px-1.5 py-0.5 font-sans text-[10px] font-bold uppercase tracking-[0.06em] text-[#6e6e6e]">
                            DEMO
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
                          <span className="inline-flex items-center border border-[#2b2b2b] bg-[#2b2b2b] px-1.5 py-0.5 font-sans text-[10px] font-bold uppercase tracking-[0.06em] text-white">
                            FLASH · $0 CAP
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
  );
}
