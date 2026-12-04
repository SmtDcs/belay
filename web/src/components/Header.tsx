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
    <header className="sticky top-0 z-20 border-b border-zinc-800/80 bg-[#07090d]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex items-center gap-3 rounded-lg transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-400">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="h-4 w-4"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 3l7 3v5c0 4.97-3.05 9.15-7 10.5C8.05 20.15 5 15.97 5 11V6l7-3z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9.5 12.2l1.8 1.8 3.4-3.8"
                />
              </svg>
            </div>
            <span className="text-lg font-semibold tracking-tight text-zinc-50">
              RescueBid
            </span>
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700/80 bg-zinc-900 px-2.5 py-0.5 text-xs font-medium text-zinc-300">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isWrongChain
                  ? "bg-amber-400"
                  : isConnected
                    ? "bg-emerald-400"
                    : "bg-rose-400"
              }`}
            />
            Avalanche Fuji
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isRescueBidDeployed && (
            <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300">
              Contract not deployed yet
            </span>
          )}

          {isWrongChain && (
            <button
              type="button"
              onClick={() => switchChain.mutate({ chainId: fujiConfig.chainId })}
              disabled={switchChain.isPending}
              className="rounded-lg border border-amber-500/50 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200 transition hover:bg-amber-500/25 disabled:opacity-50"
            >
              {switchChain.isPending ? "Switching…" : "Switch to Fuji"}
            </button>
          )}

          {isConnected && address ? (
            <div className="flex items-center gap-2">
              <span className="rounded-lg border border-zinc-800 bg-zinc-900/90 px-3 py-1.5 font-mono text-xs text-zinc-200">
                {shortenAddress(address)}
              </span>
              <button
                type="button"
                onClick={() => disconnect.mutate()}
                className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-600 hover:bg-zinc-800 hover:text-white"
              >
                Disconnect
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleConnect}
              disabled={connect.isPending || connectors.length === 0}
              className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {connect.isPending
                ? "Connecting…"
                : connectors.length === 0
                  ? "No Injected Wallet"
                  : "Connect Wallet"}
            </button>
          )}
        </div>
      </div>

      {connect.error && (
        <div className="border-t border-rose-500/20 bg-rose-950/30 px-4 py-1.5 text-center text-xs text-rose-300">
          {connect.error.message}
        </div>
      )}
    </header>
  );
}
