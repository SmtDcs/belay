"use client";

import Link from "next/link";
import {
  useConnect,
  useConnection,
  useConnectors,
  useDisconnect,
  useSwitchChain,
} from "wagmi";
import { fujiConfig, isBelayDeployed } from "@/config/abis";
import { shortenAddress } from "@/lib/format";
import { BelayMark } from "@/components/landing/BelayMark";

export type AppTab = "protect" | "keeper" | "history";

export function Header({
  activeTab,
  onTabChange,
  borrowerCount,
  rescuableCount,
  rescueCount,
}: {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  borrowerCount: number;
  rescuableCount: number;
  rescueCount: number;
}) {
  const { address, chainId, isConnected } = useConnection();
  const connectors = useConnectors();
  const connect = useConnect();
  const disconnect = useDisconnect();
  const switchChain = useSwitchChain();

  const isWrongChain = isConnected && chainId !== fujiConfig.chainId;

  const handleConnect = () => {
    const primary = connectors[0];
    if (primary) {
      connect.mutate({ connector: primary });
    }
  };

  const tabs: {
    id: AppTab;
    label: string;
    mobileLabel: string;
    badge?: number;
    highlight?: boolean;
  }[] = [
    { id: "protect", label: "Protect", mobileLabel: "Protect" },
    {
      id: "keeper",
      label: "Keeper Desk",
      mobileLabel: "Keeper",
      badge: borrowerCount,
      highlight: rescuableCount > 0,
    },
    {
      id: "history",
      label: "History",
      mobileLabel: "History",
      badge: rescueCount,
    },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-[#e5e5e5] bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-2 px-3.5 sm:gap-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3 sm:gap-5">
          <Link
            href="/"
            className="group flex shrink-0 items-center gap-2 transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e41613] sm:gap-2.5"
          >
            <BelayMark className="h-5 w-5 text-[#2b2b2b]" />
            <span className="text-[13px] font-semibold uppercase tracking-[0.14em] text-[#2b2b2b]">
              BELAY
            </span>
          </Link>

          <div className="hidden h-5 w-px bg-[#e5e5e5] md:block" />

          <nav
            aria-label="App workspace"
            className="hidden items-center gap-1 rounded-lg bg-[#f4f4f5] p-1 md:flex"
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
                    active
                      ? "bg-white text-[#2b2b2b] shadow-xs"
                      : "text-[#6e6e6e] hover:text-[#2b2b2b]"
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && tab.badge > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none font-semibold ${
                        tab.highlight
                          ? "bg-[#e41613] text-white"
                          : active
                            ? "bg-[#f4f4f5] text-[#2b2b2b]"
                            : "bg-white text-[#6e6e6e]"
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          {!isBelayDeployed && (
            <span className="hidden items-center rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 sm:inline-flex">
              Not configured
            </span>
          )}

          {isWrongChain ? (
            <button
              type="button"
              onClick={() => switchChain.mutate({ chainId: fujiConfig.chainId })}
              disabled={switchChain.isPending}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-900 transition-colors hover:bg-amber-100 disabled:opacity-50 sm:px-3 sm:text-xs"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
              {switchChain.isPending ? "Switching…" : "Switch to Fuji"}
            </button>
          ) : (
            <span
              className={`${
                isConnected ? "hidden sm:inline-flex" : "inline-flex"
              } items-center gap-1.5 rounded-lg border border-[#e5e5e5] bg-[#fafafa] px-2 py-1 font-mono text-[11px] font-medium text-[#555555] sm:px-2.5 sm:py-1.5`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isConnected ? "bg-emerald-600" : "bg-[#e41613]"
                }`}
              />
              Fuji
            </span>
          )}

          {isConnected && address ? (
            <div className="inline-flex items-center rounded-lg border border-[#e5e5e5] bg-[#fafafa] p-0.5">
              <span className="px-2 py-1 font-mono text-[11px] font-medium text-[#2b2b2b] sm:px-2.5 sm:text-xs">
                {shortenAddress(address)}
              </span>
              <button
                type="button"
                onClick={() => disconnect.mutate()}
                className="rounded-md bg-white px-2 py-1 text-[11px] font-medium text-[#555555] shadow-xs transition-colors hover:text-[#2b2b2b] sm:px-2.5 sm:text-xs"
              >
                Disconnect
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleConnect}
              disabled={connect.isPending || connectors.length === 0}
              title="Optional: you can explore everything read-only first."
              className="rounded-lg bg-[#2b2b2b] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#1a1a1a] disabled:cursor-not-allowed disabled:bg-[#e5e5e5] disabled:text-[#6e6e6e] sm:px-4"
            >
              {connect.isPending
                ? "Connecting…"
                : connectors.length === 0
                  ? "Install Core or MetaMask"
                  : "Connect Wallet"}
            </button>
          )}
        </div>
      </div>

      <nav
        aria-label="Mobile workspace"
        className="grid grid-cols-3 gap-1 border-t border-[#ececec] bg-white px-4 py-1.5 md:hidden"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? "bg-[#2b2b2b] text-white"
                  : "bg-[#f4f4f5] text-[#555555] hover:text-[#2b2b2b]"
              }`}
            >
              <span>{tab.mobileLabel}</span>
              {tab.badge !== undefined && tab.badge > 0 && (
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none font-semibold ${
                    tab.highlight
                      ? "bg-[#e41613] text-white"
                      : active
                        ? "bg-white/20 text-white"
                        : "bg-white text-[#6e6e6e]"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {connect.error && (
        <div className="border-t border-[#e41613]/30 bg-[#e41613]/5 px-4 py-1.5 text-center text-xs text-[#e41613]">
          {connect.error.message}
        </div>
      )}
    </header>
  );
}
