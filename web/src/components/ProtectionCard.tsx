"use client";

import { useMemo, useState } from "react";
import { formatUnits, parseUnits, type Address } from "viem";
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

const RULE_PRESETS = [
  {
    label: "Cautious",
    trigger: "1.30",
    target: "1.60",
    minBonus: "0.5",
    maxBonus: "1.5",
    caption: "Rescued early, cheapest bonus.",
  },
  {
    label: "Balanced (demo)",
    trigger: "1.20",
    target: "1.45",
    minBonus: "0.5",
    maxBonus: "2.0",
    caption: "The rule used in our live Fuji rescue.",
  },
  {
    label: "Last resort",
    trigger: "1.08",
    target: "1.25",
    minBonus: "1.0",
    maxBonus: "3.0",
    caption: "Only steps in just before liquidation.",
  },
] as const;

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
  viewAddress,
  previewing = false,
}: {
  onActivityChange: () => void;
  viewAddress?: Address;
  previewing?: boolean;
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

  const readAddress = viewAddress ?? address;
  const isWrongChain = isConnected && chainId !== fujiConfig.chainId;
  const canTransact =
    isRescueBidDeployed && isConnected && !isWrongChain && !previewing;

  const { data: accountData } = useReadContract({
    address: fujiConfig.pool,
    abi: aavePoolAbi,
    functionName: "getUserAccountData",
    args: readAddress ? [readAddress] : undefined,
    chainId: fujiConfig.chainId,
    query: { enabled: Boolean(readAddress) },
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
    args: readAddress ? [readAddress] : undefined,
    chainId: fujiConfig.chainId,
    query: {
      enabled: isRescueBidDeployed && Boolean(readAddress),
    },
  });

  const { data: currentAllowance, refetch: refetchAllowance } = useReadContract(
    {
      address: fujiConfig.aWavax,
      abi: erc20Abi,
      functionName: "allowance",
      args: readAddress ? [readAddress, fujiConfig.rescueBid] : undefined,
      chainId: fujiConfig.chainId,
      query: {
        enabled: isRescueBidDeployed && Boolean(readAddress),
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
            Choose when you get rescued and how much it may cost you.
          </p>
        </div>
        {isRescueBidDeployed && Boolean(readAddress) && currentRule?.active && (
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
          {readAddress && (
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

          <div className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#6e6e6e]">
              Start from a preset
            </p>
            <div className="grid grid-cols-1 divide-y divide-[#d5d5d5] border border-[#d5d5d5] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {RULE_PRESETS.map((preset) => {
                const isActive =
                  triggerInput.trim() !== "" &&
                  targetInput.trim() !== "" &&
                  minBonusInput.trim() !== "" &&
                  maxBonusInput.trim() !== "" &&
                  Number(triggerInput) === Number(preset.trigger) &&
                  Number(targetInput) === Number(preset.target) &&
                  Number(minBonusInput) === Number(preset.minBonus) &&
                  Number(maxBonusInput) === Number(preset.maxBonus);

                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setTriggerInput(preset.trigger);
                      setTargetInput(preset.target);
                      setMinBonusInput(preset.minBonus);
                      setMaxBonusInput(preset.maxBonus);
                    }}
                    className={`flex flex-col items-start p-2.5 text-left transition-colors ${
                      isActive
                        ? "bg-[#2b2b2b] text-white"
                        : "bg-[#f7f7f7] text-[#2b2b2b] hover:bg-white"
                    }`}
                  >
                    <span className="flex w-full items-center justify-between gap-1.5 text-xs font-medium">
                      <span>{preset.label}</span>
                      {isActive && (
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#e41613]" />
                      )}
                    </span>
                    <span
                      className={`mt-1 text-[11px] leading-snug ${
                        isActive ? "text-white/75" : "text-[#6e6e6e]"
                      }`}
                    >
                      {preset.caption}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#6e6e6e]">
                Rescue starts at (HF)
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
              <span className="block text-[11px] leading-snug text-[#6e6e6e]">
                Keepers may act when your health factor drops to this. Aave
                liquidates at 1.00.
              </span>
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#6e6e6e]">
                Restore to (HF)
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
              <span className="block text-[11px] leading-snug text-[#6e6e6e]">
                A rescue must bring you back up to about this level.
              </span>
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#6e6e6e]">
                Min keeper bonus (%)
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
              <span className="block text-[11px] leading-snug text-[#6e6e6e]">
                Paid when a rescue starts right at your trigger.
              </span>
            </label>

            <label className="block space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#6e6e6e]">
                Max keeper bonus (%)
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
              <span className="block text-[11px] leading-snug text-[#6e6e6e]">
                Paid if your HF falls close to 1.00. Aave&apos;s liquidation
                penalty is 5%.
              </span>
            </label>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="limited-approval-input"
                className="text-xs font-medium text-[#2b2b2b]"
              >
                Most aWAVAX a single rescue may take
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
                  }).`
                : "Connect a wallet with an Aave debt position and we'll suggest an amount. Or type your own cap."}
            </p>
            <p className="text-[11px] text-[#6e6e6e]">
              This is also the approval amount. Belay can never move more than
              this, and you can revoke it to 0 at any time.
            </p>
          </div>

          {validationError && (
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
              {!previewing && hasApprovedEnough
                ? "1. aWAVAX approved ✓"
                : "1. Approve limited aWAVAX"}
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

          {previewing && (
            <p className="text-xs text-[#6e6e6e]">
              Read-only preview. These are the demo borrower&apos;s settings,
              read live from the contract.
            </p>
          )}

          {!isConnected && (
            <p className="text-xs text-[#6e6e6e]">
              Connect a wallet (top right) to save this rule on Fuji. The two
              buttons send two transactions: a limited approval, then the rule.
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
