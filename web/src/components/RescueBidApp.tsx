"use client";

import { useCallback, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useConnection } from "wagmi";
import { fujiConfig, isRescueBidDeployed } from "@/config/abis";
import { DEMO_BORROWER } from "@/config/demo";
import { shortenAddress } from "@/lib/format";
import { fetchRescueBidLogs } from "@/lib/logs";
import { AppIntro } from "./AppIntro";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { HeroStrip } from "./HeroStrip";
import { KeeperDesk } from "./KeeperDesk";
import { PositionCard } from "./PositionCard";
import { ProtectionCard } from "./ProtectionCard";
import { RescueHistory } from "./RescueHistory";

export function RescueBidApp() {
  const { address, isConnected } = useConnection();
  const [preview, setPreview] = useState(true);

  const previewing = !isConnected && preview;
  const viewAddress = isConnected ? address : preview ? DEMO_BORROWER : undefined;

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

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#2b2b2b]">
      <Header />

      {previewing && (
        <div className="sticky top-[72px] z-20 border-b border-[#d5d5d5] bg-[#f7f7f7]">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs sm:px-6">
            <p className="text-[#2b2b2b]">
              <span className="font-medium">Preview mode:</span> you are viewing
              the live Fuji position of our demo borrower{" "}
              <span className="font-mono">{shortenAddress(DEMO_BORROWER)}</span>{" "}
              (read-only). Connect a wallet to manage your own.
            </p>
            <button
              type="button"
              onClick={() => setPreview(false)}
              className="shrink-0 border border-[#d5d5d5] bg-white px-2.5 py-1 text-xs font-medium text-[#2b2b2b] transition-colors hover:border-[#2b2b2b]"
            >
              Exit preview
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
        <AppIntro
          compact={isConnected}
          showPreviewButton={!isConnected && !preview}
          onEnablePreview={() => setPreview(true)}
        />

        <HeroStrip />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <PositionCard
            viewAddress={viewAddress}
            onEnablePreview={() => setPreview(true)}
          />
          <ProtectionCard
            onActivityChange={handleRefresh}
            viewAddress={viewAddress}
            previewing={previewing}
          />
        </div>

        <KeeperDesk
          borrowers={logsData?.borrowers ?? []}
          isLoadingLogs={isRescueBidDeployed && isLoadingLogs}
          logsError={logsError instanceof Error ? logsError : null}
          onRefresh={handleRefresh}
        />

        <RescueHistory
          rescues={logsData?.rescues ?? []}
          isLoading={isRescueBidDeployed && isLoadingLogs}
        />
      </main>
      <Footer />
    </div>
  );
}
