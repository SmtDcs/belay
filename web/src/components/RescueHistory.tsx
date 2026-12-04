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
    <section className="rounded-2xl border border-zinc-800/90 bg-zinc-900/50 p-5 sm:p-6">
      <div>
        <h2 className="text-base font-semibold text-zinc-100">
          Rescue history
        </h2>
        <p className="text-xs text-zinc-400">
          Completed rescues on Avalanche Fuji
        </p>
      </div>

      {!isRescueBidDeployed ? (
        <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-950/20 p-4 text-xs text-amber-200">
          Contract not deployed yet. Executed rescue transactions will appear
          here once deployed.
        </div>
      ) : isLoading ? (
        <div className="mt-4 space-y-2">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="h-12 animate-pulse rounded-xl border border-zinc-800 bg-zinc-950/60"
            />
          ))}
        </div>
      ) : rescues.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-zinc-800 bg-zinc-950/60 p-6 text-center text-xs text-zinc-400">
          No rescues executed yet.
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-800 text-zinc-400">
                <th className="py-2.5 pr-4 font-medium">User</th>
                <th className="py-2.5 px-3 font-medium">Keeper</th>
                <th className="py-2.5 px-3 font-medium">Repaid (USDC)</th>
                <th className="py-2.5 px-3 font-medium">
                  Keeper Got (aWAVAX)
                </th>
                <th className="py-2.5 px-3 font-medium">Bonus</th>
                <th className="py-2.5 px-3 font-medium">HF Before → After</th>
                <th className="py-2.5 pl-3 text-right font-medium">Tx</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {rescues.map((entry) => {
                const beforeTone = getHealthFactorTone(entry.hfBefore);
                const afterTone = getHealthFactorTone(entry.hfAfter);

                return (
                  <tr
                    key={`${entry.transactionHash}-${entry.logIndex}`}
                    className="hover:bg-zinc-900/40"
                  >
                    <td className="py-3 pr-4 font-mono whitespace-nowrap">
                      <a
                        href={getAddressUrl(entry.user)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 whitespace-nowrap text-zinc-200 underline decoration-zinc-700 underline-offset-2 hover:text-white"
                      >
                        {shortenAddress(entry.user)} ↗
                      </a>
                    </td>
                    <td className="py-3 px-3 font-mono whitespace-nowrap">
                      <a
                        href={getAddressUrl(entry.keeper)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 whitespace-nowrap text-zinc-300 underline decoration-zinc-700 underline-offset-2 hover:text-white"
                      >
                        {shortenAddress(entry.keeper)} ↗
                      </a>
                    </td>
                    <td className="py-3 px-3 font-mono whitespace-nowrap text-zinc-200">
                      {formatTokenAmount(entry.repaid, 6, 2)} USDC
                    </td>
                    <td className="py-3 px-3 font-mono whitespace-nowrap text-zinc-200">
                      {formatTokenAmount(entry.keeperCollateralOut, 18, 4)}{" "}
                      aWAVAX
                    </td>
                    <td className="py-3 px-3 font-mono whitespace-nowrap text-emerald-400">
                      {formatBpsPercent(entry.bonusBps)}
                    </td>
                    <td className="py-3 px-3 font-mono whitespace-nowrap">
                      <span className={getHealthToneClasses(beforeTone)}>
                        {formatHealthFactor(entry.hfBefore)}
                      </span>
                      <span className="mx-1.5 text-zinc-500">→</span>
                      <span className={getHealthToneClasses(afterTone)}>
                        {formatHealthFactor(entry.hfAfter)}
                      </span>
                    </td>
                    <td className="py-3 pl-3 text-right font-mono whitespace-nowrap">
                      <a
                        href={getTxUrl(entry.transactionHash)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 whitespace-nowrap text-zinc-300 underline decoration-zinc-700 underline-offset-2 hover:text-white"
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
