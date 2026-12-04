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
import type { RescuedEventEntry } from "@/lib/logs";

export function RescueHistory({
  rescues,
  isLoading,
}: {
  rescues: RescuedEventEntry[];
  isLoading: boolean;
}) {
  return (
    <section className="border border-[#d5d5d5] bg-white p-5 sm:p-6">
      <div>
        <h2 className="text-base font-medium tracking-[-0.02em] text-[#2b2b2b]">
          Rescue history
        </h2>
        <p className="text-xs text-[#6e6e6e]">
          Completed rescues on Avalanche Fuji
        </p>
      </div>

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
          No rescues executed yet.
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

                return (
                  <tr
                    key={`${entry.transactionHash}-${entry.logIndex}`}
                    className="hover:bg-[#f7f7f7]"
                  >
                    <td className="py-3.5 pr-4 font-mono whitespace-nowrap">
                      <a
                        href={getAddressUrl(entry.user)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 whitespace-nowrap text-[#2b2b2b] underline decoration-[#d5d5d5] underline-offset-2 hover:decoration-[#e41613]"
                      >
                        {shortenAddress(entry.user)} ↗
                      </a>
                    </td>
                    <td className="py-3.5 px-3 font-mono whitespace-nowrap">
                      <a
                        href={getAddressUrl(entry.keeper)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 whitespace-nowrap text-[#2b2b2b] underline decoration-[#d5d5d5] underline-offset-2 hover:decoration-[#e41613]"
                      >
                        {shortenAddress(entry.keeper)} ↗
                      </a>
                    </td>
                    <td className="py-3.5 px-3 font-mono whitespace-nowrap text-[#2b2b2b]">
                      {formatTokenAmount(entry.repaid, 6, 2)} USDC
                    </td>
                    <td className="py-3.5 px-3 font-mono whitespace-nowrap text-[#2b2b2b]">
                      {formatTokenAmount(entry.keeperCollateralOut, 18, 4)}{" "}
                      aWAVAX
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
