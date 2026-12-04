"use client";

import Link from "next/link";
import {
  useConnect,
  useConnection,
  useConnectors,
  useDisconnect,
  useSwitchChain,
} from "wagmi";
import { fujiConfig, isRescueBidDeployed } from "@/config/abis";
import { shortenAddress } from "@/lib/format";
import { BelayMark } from "@/components/landing/BelayMark";

export function Header() {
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

  return (
    <header className="sticky top-0 z-30 h-[72px] border-b border-[#2b2b2b]/20 bg-[#ffffff]">
      <div className="flex h-full w-full items-center justify-between gap-3">
        <div className="flex h-full items-center gap-4 pl-4 sm:pl-8">
          <Link
            href="/"
            className="group flex items-center gap-2.5 transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e41613]"
          >
            <BelayMark className="h-5 w-5 text-[#2b2b2b]" />
            <span className="text-[13px] font-medium uppercase tracking-[0.14em] text-[#2b2b2b]">
              BELAY
            </span>
          </Link>

          <span className="hidden items-center gap-2 border-l border-[#d5d5d5] pl-4 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#6e6e6e] sm:inline-flex">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isWrongChain
                  ? "bg-amber-600"
                  : isConnected
                    ? "bg-emerald-600"
                    : "bg-[#e41613]"
              }`}
            />
            Avalanche Fuji
          </span>
        </div>

        <div className="flex h-full items-stretch">
          {!isRescueBidDeployed && (
            <span className="hidden items-center border-l border-[#d5d5d5] px-4 text-xs font-medium text-amber-800 sm:flex">
              Contract not configured
            </span>
          )}

          {isWrongChain && (
            <button
              type="button"
              onClick={() => switchChain.mutate({ chainId: fujiConfig.chainId })}
              disabled={switchChain.isPending}
              className="flex h-full items-center border-l border-[#d5d5d5] bg-amber-50 px-4 text-xs font-medium text-amber-900 transition hover:bg-amber-100 disabled:opacity-50"
            >
              {switchChain.isPending ? "Switching…" : "Switch to Fuji"}
            </button>
          )}

          {isConnected && address ? (
            <div className="flex h-full items-stretch">
              <span className="flex items-center border-l border-[#d5d5d5] px-4 font-mono text-xs text-[#2b2b2b]">
                {shortenAddress(address)}
              </span>
              <button
                type="button"
                onClick={() => disconnect.mutate()}
                className="flex h-full items-center border-l border-[#2b2b2b]/20 bg-[#f7f7f7] px-5 text-xs font-medium text-[#2b2b2b] transition-colors hover:bg-[#e5e5e5]"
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
              className="flex h-full items-center justify-center rounded-none bg-[#2b2b2b] px-4 text-[13px] font-medium tracking-[-0.01em] text-white transition-colors duration-300 hover:bg-[#1a1a1a] disabled:cursor-not-allowed disabled:bg-[#e5e5e5] disabled:text-[#6e6e6e] sm:px-7"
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

      {connect.error && (
        <div className="border-t border-[#e41613]/30 bg-[#e41613]/5 px-4 py-1.5 text-center text-xs text-[#e41613]">
          {connect.error.message}
        </div>
      )}
    </header>
  );
}
