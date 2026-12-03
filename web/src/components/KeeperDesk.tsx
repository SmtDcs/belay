"use client";

import { useMemo, useState } from "react";
import type { Address } from "viem";
import {
  useConnection,
  usePublicClient,
  useReadContract,
  useReadContracts,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
import {
  erc20Abi,
  fujiConfig,
  isRescueBidDeployed,
  rescueBidAbi,
} from "@/config/abis";
import {
  formatBpsPercent,
  formatHealthFactor,
  formatTokenAmount,
  getAddressUrl,
  getHealthFactorTone,
  getHealthToneClasses,
  parseErrorMessage,
  shortenAddress,
} from "@/lib/format";
import type { ActiveBorrowerEvent } from "@/lib/logs";
import { TxStatusBanner, type TxStatusState } from "./TxStatusBanner";

interface QuoteStruct {
  rescuable: boolean;
  healthFactor: bigint;
  bonusBps: bigint;
  maxRepay: bigint;
  keeperCollateralOut: bigint;
  protocolFee: bigint;
}

interface LocalRescueMeta {
  phase: "idle" | "simulating" | "awaiting_wallet" | "submitted" | "failed";
  targetUser?: Address;
  pendingLabel: string;
  confirmedLabel: string;
  error?: string;
}

const IDLE_META: LocalRescueMeta = {
  phase: "idle",
  pendingLabel: "",
  confirmedLabel: "",
};

export function KeeperDesk({
  borrowers,
  isLoadingLogs,
  logsError,
  onRefresh,
}: {
  borrowers: ActiveBorrowerEvent[];
  isLoadingLogs: boolean;
  logsError: Error | null;
  onRefresh: () => void;
}) {
  const { address, chainId, isConnected } = useConnection();
  const publicClient = usePublicClient({ chainId: fujiConfig.chainId });
  const writeContract = useWriteContract();

  const [txHash, setTxHash] = useState<`0x${string}` | undefined>(undefined);
  const [txMeta, setTxMeta] = useState<LocalRescueMeta>(IDLE_META);

  const isWrongChain = isConnected && chainId !== fujiConfig.chainId;
  const canTransact = isRescueBidDeployed && isConnected && !isWrongChain;

  const { data: usdcBalance, refetch: refetchUsdcBalance } = useReadContract({
    address: fujiConfig.usdc,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    chainId: fujiConfig.chainId,
    query: { enabled: Boolean(address) },
  });

  const { data: usdcAllowance, refetch: refetchUsdcAllowance } =
    useReadContract({
      address: fujiConfig.usdc,
      abi: erc20Abi,
      functionName: "allowance",
      args: address ? [address, fujiConfig.rescueBid] : undefined,
      chainId: fujiConfig.chainId,
      query: { enabled: isRescueBidDeployed && Boolean(address) },
    });

  const quoteContracts = useMemo(
    () =>
      borrowers.map((b) => ({
        address: fujiConfig.rescueBid,
        abi: rescueBidAbi,
        functionName: "quote" as const,
        args: [b.user] as const,
        chainId: fujiConfig.chainId,
      })),
    [borrowers],
  );

  const {
    data: quoteResults,
    isLoading: isLoadingQuotes,
    refetch: refetchQuotes,
  } = useReadContracts({
    contracts: quoteContracts,
    query: {
      enabled: isRescueBidDeployed && borrowers.length > 0,
    },
  });

  const receipt = useWaitForTransactionReceipt({
    hash: txHash,
    chainId: fujiConfig.chainId,
    query: { enabled: Boolean(txHash) },
  });

  const txStatus: TxStatusState = useMemo(() => {
    if (txMeta.phase === "idle") return { phase: "idle", label: "" };
    if (txMeta.phase === "failed") {
      return {
        phase: "failed",
        label: txMeta.pendingLabel || "Rescue failed",
        hash: txHash,
        error: txMeta.error,
      };
    }
    if (txMeta.phase === "simulating" || txMeta.phase === "awaiting_wallet") {
      return {
        phase: txMeta.phase,
        label: txMeta.pendingLabel,
        hash: txHash,
      };
    }
    if (txHash && receipt.isError) {
      return {
        phase: "failed",
        label: "Rescue transaction failed on-chain",
        hash: txHash,
        error: parseErrorMessage(receipt.error),
      };
    }
    if (txHash && receipt.isSuccess) {
      return {
        phase: "confirmed",
        label: txMeta.confirmedLabel,
        hash: txHash,
      };
    }
    return {
      phase: "pending",
      label: txMeta.pendingLabel,
      hash: txHash,
    };
  }, [txMeta, txHash, receipt.isError, receipt.isSuccess, receipt.error]);

  const isBusy =
    txStatus.phase === "simulating" ||
    txStatus.phase === "awaiting_wallet" ||
    txStatus.phase === "pending";

  const handleRescue = async (user: Address, quote: QuoteStruct) => {
    if (!canTransact || !publicClient || !address) return;
    const minCollateralOut = (quote.keeperCollateralOut * 99n) / 100n;
    const needsApproval = (usdcAllowance ?? 0n) < quote.maxRepay;

    try {
      setTxHash(undefined);
      if (needsApproval) {
        setTxMeta({
          phase: "simulating",
          targetUser: user,
          pendingLabel: `Step 1/2: Simulating USDC.approve for ${formatTokenAmount(quote.maxRepay, 6, 2)} USDC…`,
          confirmedLabel: `Rescued ${shortenAddress(user)} successfully.`,
        });
        const simApprove = await publicClient.simulateContract({
          address: fujiConfig.usdc,
          abi: erc20Abi,
          functionName: "approve",
          args: [fujiConfig.rescueBid, quote.maxRepay],
          account: address,
        });
        setTxMeta((prev) => ({
          ...prev,
          phase: "awaiting_wallet",
          pendingLabel: "Step 1/2: Confirm USDC approval in wallet…",
        }));
        const approveHash = await writeContract.mutateAsync(simApprove.request);
        setTxHash(approveHash);
        setTxMeta((prev) => ({
          ...prev,
          phase: "submitted",
          pendingLabel: "Step 1/2: Approving USDC for rescue…",
        }));
        await publicClient.waitForTransactionReceipt({ hash: approveHash });
        await refetchUsdcAllowance();
      }

      setTxMeta({
        phase: "simulating",
        targetUser: user,
        pendingLabel: needsApproval
          ? `USDC approved. Simulating rescue for ${shortenAddress(user)}…`
          : `Simulating rescue for ${shortenAddress(user)}…`,
        confirmedLabel: `Rescued ${shortenAddress(user)} successfully.`,
      });
      const simRescue = await publicClient.simulateContract({
        address: fujiConfig.rescueBid,
        abi: rescueBidAbi,
        functionName: "rescue",
        args: [user, quote.maxRepay, minCollateralOut],
        account: address,
      });
      setTxMeta((prev) => ({
        ...prev,
        phase: "awaiting_wallet",
        pendingLabel: `Confirm rescue(${shortenAddress(user)}) in wallet…`,
      }));
      const rescueHash = await writeContract.mutateAsync(simRescue.request);
      setTxHash(rescueHash);
      setTxMeta((prev) => ({
        ...prev,
        phase: "submitted",
        pendingLabel: `Executing rescue for ${shortenAddress(user)}…`,
      }));
      await publicClient.waitForTransactionReceipt({ hash: rescueHash });
      await Promise.all([
        refetchUsdcBalance(),
        refetchUsdcAllowance(),
        refetchQuotes(),
      ]);
      onRefresh();
    } catch (err) {
      setTxMeta({
        phase: "failed",
        targetUser: user,
        pendingLabel: "Rescue failed",
        confirmedLabel: "",
        error: parseErrorMessage(err),
      });
    }
  };

  return (
    <section className="rounded-2xl border border-zinc-800/90 bg-zinc-900/50 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-100">Keeper desk</h2>
          <p className="text-xs text-zinc-400">
            Protected borrowers discovered from on-chain{" "}
            <code className="font-mono">Registered</code> events, quoted live
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="rounded-lg border border-zinc-800 bg-zinc-950/80 px-3 py-1.5">
            <span className="text-zinc-400">Your USDC: </span>
            <span className="font-mono font-medium text-zinc-100">
              {isConnected && usdcBalance !== undefined
                ? `${formatTokenAmount(usdcBalance, 6, 2)} USDC`
                : "—"}
            </span>
          </div>
          <a
            href="https://faucet.circle.com"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-lg border border-zinc-700/80 bg-zinc-900 px-3 py-1.5 font-medium text-zinc-200 transition hover:border-zinc-600 hover:bg-zinc-800"
          >
            Circle USDC Faucet ↗
          </a>
          <button
            type="button"
            onClick={() => {
              onRefresh();
              void refetchQuotes();
            }}
            disabled={!isRescueBidDeployed || isLoadingLogs}
            className="rounded-lg border border-zinc-700/80 bg-zinc-900 px-3 py-1.5 font-medium text-zinc-200 transition hover:border-zinc-600 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isLoadingLogs ? "Scanning…" : "Refresh"}
          </button>
        </div>
      </div>

      {!isRescueBidDeployed ? (
        <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-950/20 p-4 text-xs text-amber-200">
          Contract not deployed yet. Once{" "}
          <code className="font-mono">rescueBid</code> and{" "}
          <code className="font-mono">deployBlock</code> are configured,
          registered borrowers and live rescue quotes will appear here for all
          visitors.
        </div>
      ) : logsError ? (
        <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-950/20 p-4 text-xs text-rose-300">
          Failed to scan Registered events: {parseErrorMessage(logsError)}
        </div>
      ) : isLoadingLogs ? (
        <div className="mt-4 space-y-2">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="h-14 animate-pulse rounded-xl border border-zinc-800 bg-zinc-950/60"
            />
          ))}
        </div>
      ) : borrowers.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-zinc-800 bg-zinc-950/60 p-6 text-center text-xs text-zinc-400">
          No active protected borrowers found since block{" "}
          <span className="font-mono text-zinc-300">
            {fujiConfig.deployBlock}
          </span>
          .
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-800 text-zinc-400">
                <th className="py-2.5 pr-4 font-medium">Borrower</th>
                <th className="py-2.5 px-3 font-medium">Health Factor</th>
                <th className="py-2.5 px-3 font-medium">Status</th>
                <th className="py-2.5 px-3 font-medium">Bonus</th>
                <th className="py-2.5 px-3 font-medium">Max Repay (USDC)</th>
                <th className="py-2.5 px-3 font-medium">
                  Keeper Gets (aWAVAX net)
                </th>
                <th className="py-2.5 pl-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {borrowers.map((borrower, index) => {
                const quoteEntry = quoteResults?.[index];
                const quote =
                  quoteEntry?.status === "success"
                    ? (quoteEntry.result as QuoteStruct)
                    : undefined;
                const hfTone = quote
                  ? getHealthFactorTone(quote.healthFactor)
                  : "green";
                const isTargetBusy =
                  isBusy && txMeta.targetUser === borrower.user;

                return (
                  <tr key={borrower.user} className="hover:bg-zinc-900/40">
                    <td className="py-3 pr-4">
                      <a
                        href={getAddressUrl(borrower.user)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono text-zinc-200 underline decoration-zinc-700 underline-offset-2 hover:text-white"
                      >
                        {shortenAddress(borrower.user)} ↗
                      </a>
                      <div className="mt-0.5 text-[11px] text-zinc-500">
                        Trigger {Number(borrower.triggerHFBps) / 10000} → Target{" "}
                        {Number(borrower.targetHFBps) / 10000}
                      </div>
                    </td>

                    <td className="py-3 px-3 font-mono font-semibold">
                      {isLoadingQuotes ? (
                        <span className="text-zinc-500">…</span>
                      ) : quote ? (
                        <span className={getHealthToneClasses(hfTone)}>
                          {formatHealthFactor(quote.healthFactor)}
                        </span>
                      ) : (
                        <span className="text-zinc-500">—</span>
                      )}
                    </td>

                    <td className="py-3 px-3">
                      {isLoadingQuotes ? (
                        <span className="text-zinc-500">Quoting…</span>
                      ) : quote?.rescuable ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                          Rescuable
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-zinc-700 bg-zinc-800/80 px-2 py-0.5 text-[11px] text-zinc-400">
                          Standby
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-3 font-mono text-zinc-200">
                      {quote ? formatBpsPercent(quote.bonusBps) : "—"}
                    </td>

                    <td className="py-3 px-3 font-mono text-zinc-200">
                      {quote ? formatTokenAmount(quote.maxRepay, 6, 2) : "—"}
                    </td>

                    <td className="py-3 px-3 font-mono text-zinc-200">
                      {quote
                        ? formatTokenAmount(quote.keeperCollateralOut, 18, 4)
                        : "—"}
                    </td>

                    <td className="py-3 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => quote && handleRescue(borrower.user, quote)}
                        disabled={
                          !canTransact ||
                          !quote ||
                          !quote.rescuable ||
                          quote.maxRepay === 0n ||
                          isBusy
                        }
                        title={
                          !isConnected
                            ? "Connect wallet to rescue"
                            : isWrongChain
                              ? "Switch to Avalanche Fuji"
                              : !quote?.rescuable
                                ? "Position is not currently rescuable"
                                : "Approve USDC and execute rescue"
                        }
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-zinc-800 disabled:text-zinc-500"
                      >
                        {isTargetBusy ? "Working…" : "Rescue"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {!isConnected && isRescueBidDeployed && borrowers.length > 0 && (
        <p className="mt-3 text-xs text-zinc-500">
          Connect a wallet with Fuji test USDC to execute a rescue.
        </p>
      )}
      {isWrongChain && (
        <p className="mt-3 text-xs text-amber-300">
          Switch to Avalanche Fuji to execute rescues.
        </p>
      )}

      <TxStatusBanner
        status={txStatus}
        onDismiss={() => {
          setTxHash(undefined);
          setTxMeta(IDLE_META);
        }}
      />
    </section>
  );
}
