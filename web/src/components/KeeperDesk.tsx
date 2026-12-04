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
import { DEMO_BORROWER } from "@/config/demo";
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
    <section
      id="keeper-desk"
      className="scroll-mt-24 border border-[#d5d5d5] bg-white p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-medium tracking-[-0.02em] text-[#2b2b2b]">
            Keeper desk
          </h2>
          <p className="text-xs text-[#6e6e6e]">
            For keepers: protected positions and what you would earn rescuing
            them right now.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="border border-[#d5d5d5] bg-[#f7f7f7] px-3 py-1.5">
            <span className="text-[#6e6e6e]">Your USDC: </span>
            <span className="font-mono font-medium text-[#2b2b2b]">
              {isConnected && usdcBalance !== undefined
                ? `${formatTokenAmount(usdcBalance, 6, 2)} USDC`
                : "—"}
            </span>
          </div>
          <a
            href="https://faucet.circle.com"
            target="_blank"
            rel="noopener noreferrer"
            className="border border-[#d5d5d5] bg-[#f7f7f7] px-3 py-1.5 font-medium text-[#2b2b2b] transition-colors hover:border-[#2b2b2b] hover:bg-white"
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
            className="border border-[#d5d5d5] bg-[#f7f7f7] px-3 py-1.5 font-medium text-[#2b2b2b] transition-colors hover:border-[#2b2b2b] hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isLoadingLogs ? "Scanning…" : "Refresh"}
          </button>
        </div>
      </div>

      {!isRescueBidDeployed ? (
        <div className="mt-4 border border-amber-400 bg-amber-50 p-4 text-xs text-amber-900">
          Protection contract is not configured for this network yet.
        </div>
      ) : logsError ? (
        <div className="mt-4 border border-[#e41613]/40 bg-[#e41613]/5 p-4 text-xs text-[#e41613]">
          Failed to scan Registered events: {parseErrorMessage(logsError)}
        </div>
      ) : isLoadingLogs ? (
        <div className="mt-4 space-y-2">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="h-14 animate-pulse border border-[#d5d5d5] bg-[#f7f7f7]"
            />
          ))}
        </div>
      ) : borrowers.length === 0 ? (
        <div className="mt-4 border border-dashed border-[#d5d5d5] bg-[#f7f7f7] p-6 text-center text-xs text-[#6e6e6e]">
          No protected positions yet. Once a borrower saves a rule above, it
          appears here for keepers.
        </div>
      ) : (
        <>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#d5d5d5] text-[11px] font-bold uppercase tracking-[0.04em] text-[#6e6e6e]">
                  <th className="py-2.5 pr-4 font-bold">Borrower</th>
                  <th className="py-2.5 px-3 font-bold">Health Factor</th>
                  <th className="py-2.5 px-3 font-bold">Status</th>
                  <th className="py-2.5 px-3 font-bold">Bonus</th>
                  <th className="py-2.5 px-3 font-bold">You repay (USDC)</th>
                  <th className="py-2.5 px-3 font-bold">
                    You receive (aWAVAX, after fee)
                  </th>
                  <th className="py-2.5 pl-3 text-right font-bold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#d5d5d5]">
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
                  const isDemo =
                    borrower.user.toLowerCase() === DEMO_BORROWER.toLowerCase();

                  return (
                    <tr key={borrower.user} className="hover:bg-[#f7f7f7]">
                      <td className="py-3.5 pr-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <a
                            href={getAddressUrl(borrower.user)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 whitespace-nowrap font-mono text-[#2b2b2b] underline decoration-[#d5d5d5] underline-offset-2 hover:decoration-[#e41613]"
                          >
                            {shortenAddress(borrower.user)} ↗
                          </a>
                          {isDemo && (
                            <span className="inline-flex items-center border border-[#d5d5d5] bg-[#f7f7f7] px-1.5 py-0.5 font-sans text-[10px] font-bold uppercase tracking-[0.06em] text-[#6e6e6e]">
                              DEMO
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#6e6e6e]">
                          Trigger {Number(borrower.triggerHFBps) / 10000} →
                          Target {Number(borrower.targetHFBps) / 10000}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 font-mono font-semibold whitespace-nowrap">
                        {isLoadingQuotes ? (
                          <span className="text-[#6e6e6e]">…</span>
                        ) : quote ? (
                          <span className={getHealthToneClasses(hfTone)}>
                            {formatHealthFactor(quote.healthFactor)}
                          </span>
                        ) : (
                          <span className="text-[#6e6e6e]">—</span>
                        )}
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        {isLoadingQuotes ? (
                          <span className="text-[#6e6e6e]">Quoting…</span>
                        ) : quote?.rescuable ? (
                          <span className="inline-flex items-center border border-[#e41613]/40 bg-[#e41613]/10 px-2 py-0.5 text-[11px] font-medium text-[#e41613]">
                            Rescuable
                          </span>
                        ) : (
                          <span className="inline-flex items-center border border-[#d5d5d5] bg-[#f7f7f7] px-2 py-0.5 text-[11px] text-[#6e6e6e]">
                            Standby
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-3 font-mono whitespace-nowrap text-[#2b2b2b]">
                        {quote ? formatBpsPercent(quote.bonusBps) : "—"}
                      </td>

                      <td className="py-3.5 px-3 font-mono whitespace-nowrap text-[#2b2b2b]">
                        {quote ? formatTokenAmount(quote.maxRepay, 6, 2) : "—"}
                      </td>

                      <td className="py-3.5 px-3 font-mono whitespace-nowrap text-[#2b2b2b]">
                        {quote
                          ? formatTokenAmount(quote.keeperCollateralOut, 18, 4)
                          : "—"}
                      </td>

                      <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            quote && handleRescue(borrower.user, quote)
                          }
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
                          className="rounded-none bg-[#e41613] px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#c81210] disabled:cursor-not-allowed disabled:bg-[#e5e5e5] disabled:text-[#8a8a8a]"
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

          <p className="mt-3 text-[11px] text-[#6e6e6e]">
            Standby: health factor is above the owner&apos;s trigger, nothing to
            do. Rescuable: below trigger, anyone can rescue for the shown bonus.
          </p>
        </>
      )}

      {!isConnected && isRescueBidDeployed && borrowers.length > 0 && (
        <p className="mt-3 text-xs text-[#6e6e6e]">
          Connect a wallet with Fuji test USDC to execute a rescue.
        </p>
      )}
      {isWrongChain && (
        <p className="mt-3 text-xs font-medium text-amber-800">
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
