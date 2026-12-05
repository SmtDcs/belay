"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useConnection, useReadContracts } from "wagmi";
import { belayAbi, fujiConfig, isBelayDeployed } from "@/config/abis";
import { DEMO_BORROWER, DEMO_FLASH_RESCUE_TX } from "@/config/demo";
import {
  formatHealthFactor,
  formatTokenAmount,
  getTxUrl,
} from "@/lib/format";
import { fetchBelayLogs } from "@/lib/logs";
import { Footer } from "./Footer";
import { Header, type AppTab } from "./Header";
import { HeroStrip } from "./HeroStrip";
import { KeeperDesk } from "./KeeperDesk";
import { PositionCard } from "./PositionCard";
import { ProtectionCard } from "./ProtectionCard";
import { RescueHistory } from "./RescueHistory";

function tabFromHash(hash: string): AppTab | null {
  if (hash === "#keeper-desk" || hash === "#keeper") return "keeper";
  if (hash === "#history") return "history";
  if (hash === "#protect") return "protect";
  return null;
}

export function BelayApp() {
  const { address, isConnected } = useConnection();
  const [preview, setPreview] = useState(true);
  const [activeTab, setActiveTab] = useState<AppTab>("protect");
  const [triggerInput, setTriggerInput] = useState("1.20");
  const [targetInput, setTargetInput] = useState("1.45");

  useEffect(() => {
    const applyHash = () => {
      const next = tabFromHash(window.location.hash);
      if (next) setActiveTab(next);
    };
    const id = window.requestAnimationFrame(applyHash);
    window.addEventListener("hashchange", applyHash);
    return () => {
      window.cancelAnimationFrame(id);
      window.removeEventListener("hashchange", applyHash);
    };
  }, []);

  const previewing = !isConnected && preview;
  const viewAddress = isConnected
    ? address
    : preview
      ? DEMO_BORROWER
      : undefined;

  const {
    data: logsData,
    isLoading: isLoadingLogs,
    error: logsError,
    refetch: refetchLogs,
  } = useQuery({
    queryKey: [
      "belayLogs",
      fujiConfig.belay,
      fujiConfig.deployBlock,
      fujiConfig.flashRescue,
    ],
    queryFn: () => fetchBelayLogs(),
    enabled: isBelayDeployed,
  });

  const handleRefresh = useCallback(() => {
    void refetchLogs();
  }, [refetchLogs]);

  const handleTabChange = useCallback((tab: AppTab) => {
    setActiveTab(tab);
    if (typeof window !== "undefined") {
      const targetHash =
        tab === "keeper" ? "#keeper-desk" : tab === "history" ? "#history" : "";
      if (targetHash) {
        window.history.replaceState(null, "", targetHash);
      } else if (window.location.hash) {
        window.history.replaceState(null, "", window.location.pathname);
      }
    }
  }, []);

  const quoteContracts = useMemo(
    () =>
      (logsData?.borrowers ?? []).map((b) => ({
        address: fujiConfig.belay,
        abi: belayAbi,
        functionName: "quote" as const,
        args: [b.user] as const,
        chainId: fujiConfig.chainId,
      })),
    [logsData?.borrowers],
  );

  const { data: quoteResults } = useReadContracts({
    contracts: quoteContracts,
    query: {
      enabled: isBelayDeployed && (logsData?.borrowers.length ?? 0) > 0,
    },
  });

  const rescuableCount = useMemo(() => {
    if (!quoteResults) return 0;
    return quoteResults.filter(
      (entry) =>
        entry?.status === "success" &&
        Boolean((entry.result as { rescuable?: boolean } | undefined)?.rescuable),
    ).length;
  }, [quoteResults]);

  const latestFlash =
    logsData?.rescues.find((entry) => Boolean(entry.flash)) ??
    logsData?.rescues.find(
      (entry) =>
        entry.transactionHash.toLowerCase() ===
        DEMO_FLASH_RESCUE_TX.toLowerCase(),
    );

  return (
    <div className="flex min-h-screen flex-col bg-[#f6f6f6] text-[#2b2b2b]">
      <Header
        activeTab={activeTab}
        onTabChange={handleTabChange}
        borrowerCount={logsData?.borrowers.length ?? 0}
        rescuableCount={rescuableCount}
        rescueCount={logsData?.rescues.length ?? 0}
      />

      <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-5 px-4 py-5 sm:px-6 sm:py-6">
        <HeroStrip
          previewing={previewing}
          isConnected={isConnected}
          onTogglePreview={setPreview}
        />

        {activeTab === "protect" && (
          <>
            <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <PositionCard
                  viewAddress={viewAddress}
                  onEnablePreview={() => setPreview(true)}
                  draftTriggerHF={Number(triggerInput)}
                  draftTargetHF={Number(targetInput)}
                />
              </div>
              <div className="lg:col-span-7">
                <ProtectionCard
                  onActivityChange={handleRefresh}
                  viewAddress={viewAddress}
                  previewing={previewing}
                  triggerInput={triggerInput}
                  targetInput={targetInput}
                  onTriggerInputChange={setTriggerInput}
                  onTargetInputChange={setTargetInput}
                />
              </div>
            </div>

            {isBelayDeployed && (
              <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e5e5e5] bg-white px-4 py-3 text-xs shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center rounded-full bg-[#2b2b2b] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.05em] text-white">
                    Flash · $0 Cap
                  </span>
                  {isLoadingLogs ? (
                    <p className="text-[#6e6e6e]">
                      Loading latest Fuji rescue…
                    </p>
                  ) : logsError ? (
                    <p className="text-[#e41613]">
                      Unable to load live Fuji rescue logs right now.
                    </p>
                  ) : latestFlash ? (
                    <p className="text-[#444444]">
                      Latest Fuji rescue:{" "}
                      <span className="font-mono font-medium text-[#2b2b2b]">
                        {formatTokenAmount(latestFlash.repaid, 6, 2)} USDC
                      </span>{" "}
                      repaid · HF{" "}
                      <span className="font-mono font-medium text-[#2b2b2b]">
                        {formatHealthFactor(latestFlash.hfBefore)} →{" "}
                        {formatHealthFactor(latestFlash.hfAfter)}
                      </span>
                      {latestFlash.flash && (
                        <>
                          {" "}
                          ·{" "}
                          <span className="font-mono font-medium text-emerald-700">
                            +{formatTokenAmount(latestFlash.flash.profit, 6, 4)}{" "}
                            USDC
                          </span>{" "}
                          net
                        </>
                      )}
                    </p>
                  ) : (
                    <p className="text-[#6e6e6e]">
                      No Fuji flash rescues indexed in the current block window.
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {latestFlash && (
                    <a
                      href={getTxUrl(latestFlash.transactionHash)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-[#2b2b2b] underline decoration-[#d5d5d5] underline-offset-4 transition-colors hover:text-[#e41613] hover:decoration-[#e41613]"
                    >
                      View Tx ↗
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => handleTabChange("keeper")}
                    className="rounded-lg border border-[#e5e5e5] bg-[#fafafa] px-2.5 py-1 font-medium text-[#2b2b2b] transition-colors hover:border-[#2b2b2b] hover:bg-white"
                  >
                    Keeper Desk →
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTabChange("history")}
                    className="rounded-lg border border-[#e5e5e5] bg-[#fafafa] px-2.5 py-1 font-medium text-[#2b2b2b] transition-colors hover:border-[#2b2b2b] hover:bg-white"
                  >
                    Full History →
                  </button>
                </div>
              </section>
            )}
          </>
        )}

        {activeTab === "keeper" && (
          <KeeperDesk
            borrowers={logsData?.borrowers ?? []}
            isLoadingLogs={isBelayDeployed && isLoadingLogs}
            logsError={logsError instanceof Error ? logsError : null}
            onRefresh={handleRefresh}
            onViewHistory={() => handleTabChange("history")}
          />
        )}

        {activeTab === "history" && (
          <RescueHistory
            rescues={logsData?.rescues ?? []}
            isLoading={isBelayDeployed && isLoadingLogs}
            logsError={logsError instanceof Error ? logsError : null}
          />
        )}
      </main>
      <Footer />
    </div>
  );
}
