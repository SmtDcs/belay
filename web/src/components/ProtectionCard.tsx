"use client";

import { useMemo, useState } from "react";
import { formatUnits, parseUnits } from "viem";
import {
  useConnection,
  usePublicClient,
  useReadContract,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
import {
  aaveOracleAbi,
  aavePoolAbi,
  erc20Abi,
  fujiConfig,
  isRescueBidDeployed,
  rescueBidAbi,
} from "@/config/abis";
import {
  formatBpsPercent,
  formatBpsRatio,
  formatTokenAmount,
  parseErrorMessage,
} from "@/lib/format";
import { TxStatusBanner, type TxStatusState } from "./TxStatusBanner";

const MAX_UINT128 = (1n << 128n) - 1n;

interface LocalTxMeta {
  phase: "idle" | "simulating" | "awaiting_wallet" | "submitted" | "failed";
  pendingLabel: string;
  confirmedLabel: string;
  error?: string;
}

const IDLE_META: LocalTxMeta = {
  phase: "idle",
  pendingLabel: "",
  confirmedLabel: "",
};

function computeSuggestedApproval(params: {
  totalDebtBase: bigint;
  currentLiqThresholdBps: bigint;
  healthFactor: bigint;
  wavaxPriceBase: bigint;
  triggerHF: number;
  targetHF: number;
  maxBonusPct: number;
}): string | null {
  const {
    totalDebtBase,
    currentLiqThresholdBps,
    healthFactor,
    wavaxPriceBase,
    triggerHF,
    targetHF,
    maxBonusPct,
  } = params;

  if (totalDebtBase <= 0n || wavaxPriceBase <= 0n) return null;
  if (!Number.isFinite(triggerHF) || !Number.isFinite(targetHF)) return null;
  if (targetHF <= 1.0) return null;

  const debtUsd = Number(formatUnits(totalDebtBase, 8));
  const wavaxPriceUsd = Number(formatUnits(wavaxPriceBase, 8));
  if (debtUsd <= 0 || wavaxPriceUsd <= 0) return null;

  const lt = Number(currentLiqThresholdBps) / 10000;
  const currentHfRaw = Number(formatUnits(healthFactor, 18));
  const currentHf = Number.isFinite(currentHfRaw) ? currentHfRaw : triggerHF;
  const startHf = Math.min(currentHf, triggerHF);

  if (targetHF <= startHf) return null;

  const maxBonus = Math.max(0, maxBonusPct) / 100;
  const denom = targetHF - (1 + maxBonus) * lt;
  const repayUsd =
    denom > 0.05
      ? Math.min(debtUsd, (debtUsd * (targetHF - startHf)) / denom)
      : debtUsd * 0.5;

  const collateralUsdWithBonus = repayUsd * (1 + maxBonus);
  const wavaxWithBuffer = (collateralUsdWithBonus / wavaxPriceUsd) * 1.15;

  if (!Number.isFinite(wavaxWithBuffer) || wavaxWithBuffer <= 0) return null;
  return wavaxWithBuffer.toFixed(4);
}

export function ProtectionCard({
  onActivityChange,
}: {
  onActivityChange: () => void;
}) {
  const { address, chainId, isConnected } = useConnection();
  const publicClient = usePublicClient({ chainId: fujiConfig.chainId });
  const writeContract = useWriteContract();

  const [triggerInput, setTriggerInput] = useState("1.20");
  const [targetInput, setTargetInput] = useState("1.45");
  const [minBonusInput, setMinBonusInput] = useState("0.5");
  const [maxBonusInput, setMaxBonusInput] = useState("2.0");

  const [approvalEdited, setApprovalEdited] = useState(false);
  const [customApprovalInput, setCustomApprovalInput] = useState("");

  const [txHash, setTxHash] = useState<`0x${string}` | undefined>(undefined);
  const [txMeta, setTxMeta] = useState<LocalTxMeta>(IDLE_META);

  const isWrongChain = isConnected && chainId !== fujiConfig.chainId;
  const canTransact = isRescueBidDeployed && isConnected && !isWrongChain;

  const { data: accountData } = useReadContract({
    address: fujiConfig.pool,
    abi: aavePoolAbi,
    functionName: "getUserAccountData",
    args: address ? [address] : undefined,
    chainId: fujiConfig.chainId,
    query: { enabled: Boolean(address) },
  });

  const { data: wavaxPrice } = useReadContract({
    address: fujiConfig.oracle,
    abi: aaveOracleAbi,
    functionName: "getAssetPrice",
    args: [fujiConfig.wavax],
    chainId: fujiConfig.chainId,
  });

  const {
    data: currentRule,
    refetch: refetchRule,
    isLoading: isLoadingRule,
  } = useReadContract({
    address: fujiConfig.rescueBid,
    abi: rescueBidAbi,
    functionName: "getRule",
    args: address ? [address] : undefined,
    chainId: fujiConfig.chainId,
    query: {
      enabled: isRescueBidDeployed && Boolean(address),
    },
  });

  const { data: currentAllowance, refetch: refetchAllowance } = useReadContract(
    {
      address: fujiConfig.aWavax,
      abi: erc20Abi,
      functionName: "allowance",
      args: address ? [address, fujiConfig.rescueBid] : undefined,
      chainId: fujiConfig.chainId,
      query: {
        enabled: isRescueBidDeployed && Boolean(address),
      },
    },
  );

  const receipt = useWaitForTransactionReceipt({
    hash: txHash,
    chainId: fujiConfig.chainId,
    query: { enabled: Boolean(txHash) },
  });

  const triggerNum = Number(triggerInput);
  const targetNum = Number(targetInput);
  const minBonusNum = Number(minBonusInput);
  const maxBonusNum = Number(maxBonusInput);

  const suggestedApproval = useMemo(() => {
    if (!accountData || wavaxPrice === undefined) return null;
    return computeSuggestedApproval({
      totalDebtBase: accountData[1],
      currentLiqThresholdBps: accountData[3],
      healthFactor: accountData[5],
      wavaxPriceBase: wavaxPrice,
      triggerHF: triggerNum,
      targetHF: targetNum,
      maxBonusPct: maxBonusNum,
    });
  }, [accountData, wavaxPrice, triggerNum, targetNum, maxBonusNum]);

  const effectiveApprovalInput = approvalEdited
    ? customApprovalInput
    : (suggestedApproval ?? customApprovalInput);

  const parsedApproval = useMemo(() => {
    const trimmed = effectiveApprovalInput.trim();
    if (!trimmed) return null;
    try {
      const wei = parseUnits(trimmed, 18);
      if (wei <= 0n || wei > MAX_UINT128) return null;
      return wei;
    } catch {
      return null;
    }
  }, [effectiveApprovalInput]);

  const validationError = useMemo(() => {
    if (!Number.isFinite(triggerNum) || triggerNum <= 1.0 || triggerNum > 6.5) {
      return "Trigger HF must be > 1.00 and ≤ 6.50.";
    }
    if (
      !Number.isFinite(targetNum) ||
      targetNum < triggerNum + 0.02 ||
      targetNum > 6.5
    ) {
      return "Target HF must be at least 0.02 above Trigger HF and ≤ 6.50.";
    }
    if (!Number.isFinite(minBonusNum) || minBonusNum < 0 || minBonusNum > 10) {
      return "Min bonus % must be between 0 and 10.";
    }
    if (
      !Number.isFinite(maxBonusNum) ||
      maxBonusNum < minBonusNum ||
      maxBonusNum > 10
    ) {
      return "Max bonus % must be ≥ Min bonus % and ≤ 10.";
    }
    if (!parsedApproval) {
      return "Enter a valid limited aWAVAX approval amount (> 0).";
    }
    return null;
  }, [triggerNum, targetNum, minBonusNum, maxBonusNum, parsedApproval]);

  const txStatus: TxStatusState = useMemo(() => {
    if (txMeta.phase === "idle") return { phase: "idle", label: "" };
    if (txMeta.phase === "failed") {
      return {
        phase: "failed",
        label: txMeta.pendingLabel || "Transaction failed",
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
        label: "Transaction failed on-chain",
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

  const handleApprove = async () => {
    if (!canTransact || !publicClient || !address || !parsedApproval) return;
    try {
      setTxHash(undefined);
      setTxMeta({
        phase: "simulating",
        pendingLabel: "Simulating limited aWAVAX approval…",
        confirmedLabel: "Limited aWAVAX approval confirmed. Ready for step 2.",
      });
      const sim = await publicClient.simulateContract({
        address: fujiConfig.aWavax,
        abi: erc20Abi,
        functionName: "approve",
        args: [fujiConfig.rescueBid, parsedApproval],
        account: address,
      });
      setTxMeta((prev) => ({
        ...prev,
        phase: "awaiting_wallet",
        pendingLabel: "Confirm limited aWAVAX approval in wallet…",
      }));
      const hash = await writeContract.mutateAsync(sim.request);
      setTxHash(hash);
      setTxMeta((prev) => ({
        ...prev,
        phase: "submitted",
        pendingLabel: "Approving limited aWAVAX allowance…",
      }));
      await publicClient.waitForTransactionReceipt({ hash });
      await refetchAllowance();
    } catch (err) {
      setTxMeta({
        phase: "failed",
        pendingLabel: "Approval failed",
        confirmedLabel: "",
        error: parseErrorMessage(err),
      });
    }
  };

  const handleRegister = async () => {
    if (!canTransact || !publicClient || !address || !parsedApproval) return;
    const triggerBps = Math.round(triggerNum * 10000);
    const targetBps = Math.round(targetNum * 10000);
    const minBps = Math.round(minBonusNum * 100);
    const maxBps = Math.round(maxBonusNum * 100);

    try {
      setTxHash(undefined);
      setTxMeta({
        phase: "simulating",
        pendingLabel: "Simulating rescue rule registration…",
        confirmedLabel: "Belay protection enabled.",
      });
      const sim = await publicClient.simulateContract({
        address: fujiConfig.rescueBid,
        abi: rescueBidAbi,
        functionName: "register",
        args: [
          fujiConfig.wavax,
          fujiConfig.usdc,
          triggerBps,
          targetBps,
          minBps,
          maxBps,
          parsedApproval,
        ],
        account: address,
      });
      setTxMeta((prev) => ({
        ...prev,
        phase: "awaiting_wallet",
        pendingLabel: "Confirm protection registration in wallet…",
      }));
      const hash = await writeContract.mutateAsync(sim.request);
      setTxHash(hash);
      setTxMeta((prev) => ({
        ...prev,
        phase: "submitted",
        pendingLabel: "Enabling Belay protection…",
      }));
      await publicClient.waitForTransactionReceipt({ hash });
      await refetchRule();
      onActivityChange();
    } catch (err) {
      setTxMeta({
        phase: "failed",
        pendingLabel: "Registration failed",
        confirmedLabel: "",
        error: parseErrorMessage(err),
      });
    }
  };

  const handleDisableAndRevoke = async () => {
    if (!canTransact || !publicClient || !address) return;
    const hasRule = Boolean(currentRule?.active);
    const hasAllowance = (currentAllowance ?? 0n) > 0n;

    if (!hasRule && !hasAllowance) return;

    try {
      setTxHash(undefined);
      if (hasRule) {
        setTxMeta({
          phase: "simulating",
          pendingLabel: hasAllowance
            ? "Step 1/2: Simulating unregister…"
            : "Simulating unregister…",
          confirmedLabel: "Protection disabled.",
        });
        const simUnreg = await publicClient.simulateContract({
          address: fujiConfig.rescueBid,
          abi: rescueBidAbi,
          functionName: "unregister",
          account: address,
        });
        setTxMeta((prev) => ({
          ...prev,
          phase: "awaiting_wallet",
          pendingLabel: hasAllowance
            ? "Step 1/2: Confirm unregister in wallet…"
            : "Confirm unregister in wallet…",
        }));
        const unregHash = await writeContract.mutateAsync(simUnreg.request);
        setTxHash(unregHash);
        setTxMeta((prev) => ({
          ...prev,
          phase: "submitted",
          pendingLabel: hasAllowance
            ? "Step 1/2: Disabling rescue rule…"
            : "Disabling rescue rule…",
        }));
        await publicClient.waitForTransactionReceipt({ hash: unregHash });
        await refetchRule();
        onActivityChange();
      }

      if (hasAllowance) {
        setTxMeta({
          phase: "simulating",
          pendingLabel: hasRule
            ? "Step 1/2 confirmed. Simulating step 2/2: revoke aWAVAX approval…"
            : "Simulating aWAVAX revoke (approve 0)…",
          confirmedLabel: hasRule
            ? "Protection disabled and aWAVAX approval revoked to 0."
            : "aWAVAX approval revoked to 0.",
        });
        const simRevoke = await publicClient.simulateContract({
          address: fujiConfig.aWavax,
          abi: erc20Abi,
          functionName: "approve",
          args: [fujiConfig.rescueBid, 0n],
          account: address,
        });
        setTxMeta((prev) => ({
          ...prev,
          phase: "awaiting_wallet",
          pendingLabel: hasRule
            ? "Step 2/2: Confirm aWAVAX revoke (approve 0) in wallet…"
            : "Confirm aWAVAX revoke (approve 0) in wallet…",
        }));
        const revokeHash = await writeContract.mutateAsync(simRevoke.request);
        setTxHash(revokeHash);
        setTxMeta((prev) => ({
          ...prev,
          phase: "submitted",
          pendingLabel: hasRule
            ? "Step 2/2: Revoking aWAVAX approval…"
            : "Revoking aWAVAX approval…",
        }));
        await publicClient.waitForTransactionReceipt({ hash: revokeHash });
        await refetchAllowance();
      }
    } catch (err) {
      setTxMeta({
        phase: "failed",
        pendingLabel: "Disable / revoke failed",
        confirmedLabel: "",
        error: parseErrorMessage(err),
      });
    }
  };

  const hasApprovedEnough =
    parsedApproval !== null &&
    currentAllowance !== undefined &&
    currentAllowance >= parsedApproval;

  return (
    <section className="border border-[#d5d5d5] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-medium tracking-[-0.02em] text-[#2b2b2b]">
            Protection
          </h2>
          <p className="text-xs text-[#6e6e6e]">
            Set trigger, target, and collateral cap.
          </p>
        </div>
        {isRescueBidDeployed && isConnected && currentRule?.active && (
          <span className="inline-flex items-center gap-1.5 border border-emerald-600/40 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
            Active rule
          </span>
        )}
      </div>

      {!isRescueBidDeployed ? (
        <div className="mt-4 border border-amber-400 bg-amber-50 p-4 text-xs text-amber-900">
          Protection contract is not configured for this network yet.
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          {isConnected && address && (
            <div className="border border-[#d5d5d5] bg-[#f7f7f7] p-3.5 text-xs">
              {isLoadingRule ? (
                <p className="text-[#6e6e6e]">Loading current rule…</p>
              ) : currentRule?.active ? (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div>
                    <p className="text-[#6e6e6e]">Trigger → Target HF</p>
                    <p className="mt-0.5 font-mono font-medium text-[#2b2b2b]">
                      {formatBpsRatio(currentRule.triggerHFBps)} →{" "}
                      {formatBpsRatio(currentRule.targetHFBps)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#6e6e6e]">Bonus curve</p>
                    <p className="mt-0.5 font-mono font-medium text-[#2b2b2b]">
                      {formatBpsPercent(currentRule.minBonusBps)} –{" "}
                      {formatBpsPercent(currentRule.maxBonusBps)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#6e6e6e]">Max seize / rescue</p>
                    <p className="mt-0.5 font-mono font-medium text-[#2b2b2b]">
                      {formatTokenAmount(currentRule.maxSeizePerRescue, 18, 4)}{" "}
                      aWAVAX
                    </p>
                  </div>
                  <div>
                    <p className="text-[#6e6e6e]">Current allowance</p>
                    <p className="mt-0.5 font-mono font-medium text-[#2b2b2b]">
                      {currentAllowance !== undefined
                        ? `${formatTokenAmount(currentAllowance, 18, 4)} aWAVAX`
                        : "—"}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[#6e6e6e]">
                    No active rescue rule for this wallet.
                  </span>
                  {currentAllowance !== undefined && currentAllowance > 0n && (
                    <span className="font-mono text-[#2b2b2b]">
                      Existing allowance:{" "}
                      {formatTokenAmount(currentAllowance, 18, 4)} aWAVAX
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label className="block space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#6e6e6e]">
                Trigger HF
              </span>
              <input
                type="number"
                step="0.01"
                min="1.01"
                max="6.50"
                value={triggerInput}
                onChange={(e) => setTriggerInput(e.target.value)}
                className="w-full rounded-none border border-[#d5d5d5] bg-[#f7f7f7] px-3 py-2 font-mono text-sm text-[#2b2b2b] outline-none transition-colors focus:border-[#2b2b2b] focus:bg-white"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#6e6e6e]">
                Target HF
              </span>
              <input
                type="number"
                step="0.01"
                min="1.05"
                max="6.50"
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
                className="w-full rounded-none border border-[#d5d5d5] bg-[#f7f7f7] px-3 py-2 font-mono text-sm text-[#2b2b2b] outline-none transition-colors focus:border-[#2b2b2b] focus:bg-white"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#6e6e6e]">
                Min bonus (%)
              </span>
              <input
                type="number"
                step="0.1"
                min="0"
                max="10"
                value={minBonusInput}
                onChange={(e) => setMinBonusInput(e.target.value)}
                className="w-full rounded-none border border-[#d5d5d5] bg-[#f7f7f7] px-3 py-2 font-mono text-sm text-[#2b2b2b] outline-none transition-colors focus:border-[#2b2b2b] focus:bg-white"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#6e6e6e]">
                Max bonus (%)
              </span>
              <input
                type="number"
                step="0.1"
                min="0"
                max="10"
                value={maxBonusInput}
                onChange={(e) => setMaxBonusInput(e.target.value)}
                className="w-full rounded-none border border-[#d5d5d5] bg-[#f7f7f7] px-3 py-2 font-mono text-sm text-[#2b2b2b] outline-none transition-colors focus:border-[#2b2b2b] focus:bg-white"
              />
            </label>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="limited-approval-input"
                className="text-xs font-medium text-[#2b2b2b]"
              >
                Limited aWAVAX approval &amp; max seize per rescue
              </label>
              {suggestedApproval && approvalEdited && (
                <button
                  type="button"
                  onClick={() => setApprovalEdited(false)}
                  className="text-xs font-medium text-[#e41613] hover:underline"
                >
                  Reset to suggested ({suggestedApproval})
                </button>
              )}
            </div>
            <div className="relative">
              <input
                id="limited-approval-input"
                type="text"
                inputMode="decimal"
                placeholder="e.g. 2.5000"
                value={effectiveApprovalInput}
                onChange={(e) => {
                  setApprovalEdited(true);
                  setCustomApprovalInput(e.target.value);
                }}
                className="w-full rounded-none border border-[#d5d5d5] bg-[#f7f7f7] px-3 py-2 pr-20 font-mono text-sm text-[#2b2b2b] outline-none transition-colors focus:border-[#2b2b2b] focus:bg-white"
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs text-[#6e6e6e]">
                aWAVAX
              </span>
            </div>
            <p className="text-[11px] text-[#6e6e6e]">
              {suggestedApproval
                ? `Suggested: ${suggestedApproval} aWAVAX (1 full rescue to HF ${targetInput} + 15% buffer${
                    wavaxPrice !== undefined
                      ? ` at $${Number(formatUnits(wavaxPrice, 8)).toFixed(2)}/AVAX`
                      : ""
                  }). `
                : "Connect with an active Aave debt position for an automatic estimate, or enter a custom cap. "}
              <span className="text-[#8a8a8a]">Capped approval only.</span>
            </p>
          </div>

          {(isConnected || approvalEdited) && validationError && (
            <p className="text-xs font-medium text-[#e41613]">
              {validationError}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleApprove}
              disabled={!canTransact || Boolean(validationError) || isBusy}
              className="rounded-none border border-[#2b2b2b] bg-white px-4 py-2 text-xs font-medium text-[#2b2b2b] transition-colors hover:bg-[#f2f2f2] disabled:cursor-not-allowed disabled:border-[#d5d5d5] disabled:bg-[#f2f2f2] disabled:text-[#9a9a9a]"
            >
              {hasApprovedEnough
                ? "1. aWAVAX approved ✓"
                : "1. Approve aWAVAX (limited)"}
            </button>

            <button
              type="button"
              onClick={handleRegister}
              disabled={!canTransact || Boolean(validationError) || isBusy}
              className="rounded-none bg-[#2b2b2b] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1a1a1a] disabled:cursor-not-allowed disabled:bg-[#e5e5e5] disabled:text-[#8a8a8a]"
            >
              2. Enable protection
            </button>

            {(currentRule?.active || (currentAllowance ?? 0n) > 0n) && (
              <button
                type="button"
                onClick={handleDisableAndRevoke}
                disabled={!canTransact || isBusy}
                className="rounded-none border border-[#e41613]/40 bg-[#e41613]/5 px-4 py-2 text-xs font-medium text-[#e41613] transition-colors hover:bg-[#e41613]/10 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Disable + revoke approval
              </button>
            )}
          </div>

          {!isConnected && (
            <p className="text-xs text-[#6e6e6e]">
              Connect your wallet to approve aWAVAX and enable protection.
            </p>
          )}
          {isWrongChain && (
            <p className="text-xs font-medium text-amber-800">
              Switch to Avalanche Fuji to submit transactions.
            </p>
          )}

          <TxStatusBanner
            status={txStatus}
            onDismiss={() => {
              setTxHash(undefined);
              setTxMeta(IDLE_META);
            }}
          />
        </div>
      )}
    </section>
  );
}
