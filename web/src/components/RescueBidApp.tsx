"use client";

import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { usePublicClient } from "wagmi";
import { fujiConfig, isRescueBidDeployed } from "@/config/abis";
import { fetchRescueBidLogs } from "@/lib/logs";
import { Footer } from "./Footer";
import { Header } from "./Header";
import { HeroStrip } from "./HeroStrip";
import { KeeperDesk } from "./KeeperDesk";
import { PositionCard } from "./PositionCard";
import { ProtectionCard } from "./ProtectionCard";
import { RescueHistory } from "./RescueHistory";

export function RescueBidApp() {
  const publicClient = usePublicClient({ chainId: fujiConfig.chainId });

  const {
    data: logsData,
    isLoading: isLoadingLogs,
    error: logsError,
    refetch: refetchLogs,
  } = useQuery({
    queryKey: ["rescueBidLogs", fujiConfig.rescueBid, fujiConfig.deployBlock],
    queryFn: async () => {
      if (!publicClient) {
        throw new Error("Fuji public client unavailable");
      }
      return fetchRescueBidLogs(publicClient);
    },
    enabled: isRescueBidDeployed && Boolean(publicClient),
  });

  const handleRefresh = useCallback(() => {
    void refetchLogs();
  }, [refetchLogs]);

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
        <HeroStrip />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <PositionCard />
          <ProtectionCard onActivityChange={handleRefresh} />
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
