"use client";

import { useCallback, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useConnection } from "wagmi";
import { fujiConfig, isRescueBidDeployed } from "@/config/abis";
import { DEMO_BORROWER, DEMO_FLASH_RESCUE_TX } from "@/config/demo";
import {
  formatHealthFactor,
  formatTokenAmount,
  getTxUrl,
} from "@/lib/format";
import { fetchRescueBidLogs } from "@/lib/logs";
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

export function RescueBidApp() {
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
      "rescueBidLogs",
      fujiConfig.rescueBid,
      fujiConfig.deployBlock,
      fujiConfig.flashRescue,
    ],
    queryFn: () => fetchRescueBidLogs(),
    enabled: isRescueBidDeployed,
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

  const latestFlash = logsData?.rescues.find(
    (entry) =>
      entry.transactionHash.toLowerCase() ===
      DEMO_FLASH_RESCUE_TX.toLowerCase(),
  );

  const proofRepaid = latestFlash
    ? formatTokenAmount(latestFlash.repaid, 6, 2)
    : "0.39";
  const proofHfBefore = latestFlash
    ? formatHealthFactor(latestFlash.hfBefore)
    : "1.09";
  const proofHfAfter = latestFlash
    ? formatHealthFactor(latestFlash.hfAfter)
    : "1.45";
  const proofProfit = latestFlash?.flash
    ? formatTokenAmount(latestFlash.flash.profit, 6, 4)
    : "0.0029";

  return (
    <div className="flex min-h-screen flex-col bg-[#f6f6f6] text-[#2b2b2b]">
      <Header
        activeTab={activeTab}
        onTabChange={handleTabChange}
        borrowerCount={logsData?.borrowers.length ?? 0}
        rescuableCount={0}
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

            {isRescueBidDeployed && (
              <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e5e5e5] bg-white px-4 py-3 text-xs shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center rounded-full bg-[#2b2b2b] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.05em] text-white">
                    Flash · $0 Cap
                  </span>
                  <p className="text-[#444444]">
                    Latest Fuji rescue:{" "}
                    <span className="font-mono font-medium text-[#2b2b2b]">
                      {proofRepaid} USDC
                    </span>{" "}
                    repaid · HF{" "}
                    <span className="font-mono font-medium text-[#2b2b2b]">
                      {proofHfBefore} → {proofHfAfter}
                    </span>{" "}
                    ·{" "}
                    <span className="font-mono font-medium text-emerald-700">
                      +{proofProfit} USDC
                    </span>{" "}
                    net
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href={getTxUrl(DEMO_FLASH_RESCUE_TX)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-[#2b2b2b] underline decoration-[#d5d5d5] underline-offset-4 transition-colors hover:text-[#e41613] hover:decoration-[#e41613]"
                  >
                    View Tx ↗
                  </a>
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
            isLoadingLogs={isRescueBidDeployed && isLoadingLogs}
            logsError={logsError instanceof Error ? logsError : null}
            onRefresh={handleRefresh}
            onViewHistory={() => handleTabChange("history")}
          />
        )}

        {activeTab === "history" && (
          <RescueHistory
            rescues={logsData?.rescues ?? []}
            isLoading={isRescueBidDeployed && isLoadingLogs}
          />
        )}
      </main>
      <Footer />
    </div>
  );
}
