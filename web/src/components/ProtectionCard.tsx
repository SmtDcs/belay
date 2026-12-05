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
  isBelayDeployed,
  belayAbi,
} from "@/config/abis";
import { parseErrorMessage } from "@/lib/format";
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
    range: "1.30 → 1.60",
  },
  {
    label: "Balanced",
    trigger: "1.20",
    target: "1.45",
    minBonus: "0.5",
    maxBonus: "2.0",
    range: "1.20 → 1.45",
  },
  {
    label: "Last Resort",
    trigger: "1.08",
    target: "1.25",
    minBonus: "1.0",
    maxBonus: "3.0",
    range: "1.08 → 1.25",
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
  triggerInput: controlledTrigger,
  targetInput: controlledTarget,
  onTriggerInputChange,
  onTargetInputChange,
}: {
  onActivityChange: () => void;
  viewAddress?: Address;
  previewing?: boolean;
  triggerInput?: string;
  targetInput?: string;
  onTriggerInputChange?: (value: string) => void;
  onTargetInputChange?: (value: string) => void;
}) {
  const { address, chainId, isConnected } = useConnection();
  const publicClient = usePublicClient({ chainId: fujiConfig.chainId });
  const writeContract = useWriteContract();

  const [localTrigger, setLocalTrigger] = useState("1.20");
  const [localTarget, setLocalTarget] = useState("1.45");
  const [minBonusInput, setMinBonusInput] = useState("0.5");
  const [maxBonusInput, setMaxBonusInput] = useState("2.0");

  const triggerInput = controlledTrigger ?? localTrigger;
  const targetInput = controlledTarget ?? localTarget;
  const setTriggerInput = onTriggerInputChange ?? setLocalTrigger;
  const setTargetInput = onTargetInputChange ?? setLocalTarget;

  const [approvalEdited, setApprovalEdited] = useState(false);
  const [customApprovalInput, setCustomApprovalInput] = useState("");

  const [txHash, setTxHash] = useState<`0x${string}` | undefined>(undefined);
  const [txMeta, setTxMeta] = useState<LocalTxMeta>(IDLE_META);

  const readAddress = viewAddress ?? address;
  const isWrongChain = isConnected && chainId !== fujiConfig.chainId;
  const canTransact =
    isBelayDeployed && isConnected && !isWrongChain && !previewing;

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

  const { data: currentRule, refetch: refetchRule } = useReadContract({
    address: fujiConfig.belay,
    abi: belayAbi,
    functionName: "getRule",
    args: readAddress ? [readAddress] : undefined,
    chainId: fujiConfig.chainId,
    query: {
      enabled: isBelayDeployed && Boolean(readAddress),
    },
  });

  const { data: currentAllowance, refetch: refetchAllowance } = useReadContract(
    {
      address: fujiConfig.aWavax,
      abi: erc20Abi,
      functionName: "allowance",
      args: readAddress ? [readAddress, fujiConfig.belay] : undefined,
      chainId: fujiConfig.chainId,
      query: {
        enabled: isBelayDeployed && Boolean(readAddress),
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
    const triggerBps = Math.round(triggerNum * 10000);
    const targetBps = Math.round(targetNum * 10000);
    const minBonusBps = Math.round(minBonusNum * 100);
    const maxBonusBps = Math.round(maxBonusNum * 100);

    if (!Number.isFinite(triggerNum) || triggerBps <= 10000 || triggerBps > 65000) {
      return "Trigger HF must be > 1.00 and ≤ 6.50.";
    }
    if (
      !Number.isFinite(targetNum) ||
      targetBps < triggerBps + 200 ||
      targetBps > 65000
    ) {
      return "Target HF must be at least 0.02 above Trigger HF and ≤ 6.50.";
    }
    if (!Number.isFinite(minBonusNum) || minBonusBps < 0 || minBonusBps > 1000) {
      return "Min bonus % must be between 0 and 10.";
    }
    if (
      !Number.isFinite(maxBonusNum) ||
      maxBonusBps < minBonusBps ||
      maxBonusBps > 1000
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
    if (txHash && (receipt.isError || receipt.data?.status === "reverted")) {
      return {
        phase: "failed",
        label: "Transaction failed on-chain",
        hash: txHash,
        error: receipt.isError
          ? parseErrorMessage(receipt.error)
          : "Transaction reverted on-chain.",
      };
    }
    if (txHash && receipt.isSuccess && receipt.data?.status === "success") {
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
  }, [
    txMeta,
    txHash,
    receipt.isError,
    receipt.isSuccess,
    receipt.error,
    receipt.data?.status,
  ]);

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
        args: [fujiConfig.belay, parsedApproval],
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
        address: fujiConfig.belay,
        abi: belayAbi,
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
          address: fujiConfig.belay,
          abi: belayAbi,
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
          args: [fujiConfig.belay, 0n],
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
    <section className="rounded-xl border border-[#e5e5e5] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold tracking-[-0.02em] text-[#2b2b2b]">
            Protection Guardrail
          </h2>
          <p className="mt-0.5 text-xs text-[#6e6e6e]">
            Keep your existing Aave position. One limited approval, zero custody.
          </p>
        </div>
      </div>

      {!isBelayDeployed ? (
        <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
          Protection contract is not configured for this network yet.
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          {/* Segmented Preset Control */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[#6e6e6e]">
              Strategy Preset
            </p>
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#f4f4f5] p-1">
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
                    className={`flex flex-col items-start rounded-md px-3 py-2 text-left transition-all ${
                      isActive
                        ? "bg-white text-[#2b2b2b] shadow-xs"
                        : "text-[#6e6e6e] hover:text-[#2b2b2b]"
                    }`}
                  >
                    <span className="flex w-full items-center justify-between gap-1.5 text-xs font-medium">
                      <span>{preset.label}</span>
                      {isActive && (
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#e41613]" />
                      )}
                    </span>
                    <span className="mt-0.5 font-mono text-[11px] text-[#6e6e6e]">
                      {preset.range}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2x2 Parameters Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6e6e6e]">
                <span>Trigger HF</span>
                <span className="font-normal normal-case tracking-normal text-[#8a8a8a]">
                  Rescue starts below
                </span>
              </span>
              <div className="relative">
                <input
                  type="number"
                  step="0.01"
                  min="1.01"
                  max="6.50"
                  value={triggerInput}
                  onChange={(e) => setTriggerInput(e.target.value)}
                  className="w-full rounded-lg border border-[#dcdcdc] bg-[#fafafa] px-3 py-2 pr-10 font-mono text-sm text-[#2b2b2b] outline-none transition-colors focus:border-[#2b2b2b] focus:bg-white"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[11px] text-[#8a8a8a]">
                  HF
                </span>
              </div>
            </label>

            <label className="block space-y-1">
              <span className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6e6e6e]">
                <span>Target HF</span>
                <span className="font-normal normal-case tracking-normal text-[#8a8a8a]">
                  Restores safety to
                </span>
              </span>
              <div className="relative">
                <input
                  type="number"
                  step="0.01"
                  min="1.05"
                  max="6.50"
                  value={targetInput}
                  onChange={(e) => setTargetInput(e.target.value)}
                  className="w-full rounded-lg border border-[#dcdcdc] bg-[#fafafa] px-3 py-2 pr-10 font-mono text-sm text-[#2b2b2b] outline-none transition-colors focus:border-[#2b2b2b] focus:bg-white"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[11px] text-[#8a8a8a]">
                  HF
                </span>
              </div>
            </label>

            <label className="block space-y-1">
              <span className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6e6e6e]">
                <span>Min Bonus</span>
                <span className="font-normal normal-case tracking-normal text-[#8a8a8a]">
                  At trigger HF
                </span>
              </span>
              <div className="relative">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="10"
                  value={minBonusInput}
                  onChange={(e) => setMinBonusInput(e.target.value)}
                  className="w-full rounded-lg border border-[#dcdcdc] bg-[#fafafa] px-3 py-2 pr-8 font-mono text-sm text-[#2b2b2b] outline-none transition-colors focus:border-[#2b2b2b] focus:bg-white"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[11px] text-[#8a8a8a]">
                  %
                </span>
              </div>
            </label>

            <label className="block space-y-1">
              <span className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6e6e6e]">
                <span>Max Bonus</span>
                <span className="font-normal normal-case tracking-normal text-[#8a8a8a]">
                  vs 5–9% Aave Liq.
                </span>
              </span>
              <div className="relative">
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="10"
                  value={maxBonusInput}
                  onChange={(e) => setMaxBonusInput(e.target.value)}
                  className="w-full rounded-lg border border-[#dcdcdc] bg-[#fafafa] px-3 py-2 pr-8 font-mono text-sm text-[#2b2b2b] outline-none transition-colors focus:border-[#2b2b2b] focus:bg-white"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[11px] text-[#8a8a8a]">
                  %
                </span>
              </div>
            </label>
          </div>

          {/* Limited Collateral Cap Input */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="limited-approval-input"
                className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#6e6e6e]"
              >
                Max aWAVAX per rescue &amp; approval cap
              </label>
              {suggestedApproval && approvalEdited ? (
                <button
                  type="button"
                  onClick={() => setApprovalEdited(false)}
                  className="text-[11px] font-medium text-[#e41613] hover:underline"
                >
                  Use suggested ({suggestedApproval})
                </button>
              ) : suggestedApproval ? (
                <span className="text-[11px] text-[#8a8a8a]">
                  Suggested +15% buffer
                  {wavaxPrice !== undefined
                    ? ` ($${Number(formatUnits(wavaxPrice, 8)).toFixed(2)}/AVAX)`
                    : ""}
                </span>
              ) : null}
            </div>
            <div className="relative">
              <input
                id="limited-approval-input"
                type="text"
                inputMode="decimal"
                placeholder="e.g. 0.2000"
                value={effectiveApprovalInput}
                onChange={(e) => {
                  setApprovalEdited(true);
                  setCustomApprovalInput(e.target.value);
                }}
                className="w-full rounded-lg border border-[#dcdcdc] bg-[#fafafa] px-3 py-2 pr-20 font-mono text-sm text-[#2b2b2b] outline-none transition-colors focus:border-[#2b2b2b] focus:bg-white"
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs text-[#6e6e6e]">
                aWAVAX
              </span>
            </div>
            <p className="text-[11px] text-[#6e6e6e]">
              Limited approval cap. Revocable anytime.
            </p>
          </div>

          {/* Live Rule Summary Strip */}
          {!validationError && (
            <div className="rounded-lg border border-[#e8e8e8] bg-[#f7f7f7] px-3.5 py-2.5 text-xs text-[#444444]">
              Below HF{" "}
              <span className="font-mono font-semibold text-[#2b2b2b]">
                {triggerNum.toFixed(2)}
              </span>
              , keepers can repay debt back to HF{" "}
              <span className="font-mono font-semibold text-[#2b2b2b]">
                {targetNum.toFixed(2)}
              </span>{" "}
              for a{" "}
              <span className="font-mono font-semibold text-[#2b2b2b]">
                {minBonusNum.toFixed(1)}%–{maxBonusNum.toFixed(1)}%
              </span>{" "}
              bonus (max{" "}
              <span className="font-mono font-semibold text-[#2b2b2b]">
                {effectiveApprovalInput || "—"} aWAVAX
              </span>
              ).
            </div>
          )}

          {validationError && (
            <p className="text-xs font-medium text-[#e41613]">
              {validationError}
            </p>
          )}

          {/* Guided 2-Step Action Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleApprove}
                disabled={!canTransact || Boolean(validationError) || isBusy}
                className={`rounded-lg border px-4 py-2 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                  !previewing && hasApprovedEnough
                    ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                    : "border-[#2b2b2b] bg-white text-[#2b2b2b] hover:bg-[#f4f4f5]"
                }`}
              >
                {!previewing && hasApprovedEnough
                  ? "✓ 1. aWAVAX Approved"
                  : "1. Approve aWAVAX"}
              </button>

              <button
                type="button"
                onClick={handleRegister}
                disabled={
                  !canTransact ||
                  Boolean(validationError) ||
                  isBusy ||
                  (!currentRule?.active && !hasApprovedEnough)
                }
                title={
                  !currentRule?.active && !hasApprovedEnough
                    ? "Approve aWAVAX in Step 1 first so keepers can execute rescues"
                    : undefined
                }
                className="rounded-lg bg-[#2b2b2b] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#1a1a1a] disabled:cursor-not-allowed disabled:bg-[#e5e5e5] disabled:text-[#8a8a8a]"
              >
                {currentRule?.active
                  ? "2. Update Rule"
                  : "2. Enable Protection"}
              </button>
            </div>

            {(currentRule?.active || (currentAllowance ?? 0n) > 0n) && (
              <button
                type="button"
                onClick={handleDisableAndRevoke}
                disabled={!canTransact || isBusy}
                className="rounded-lg px-3 py-2 text-xs font-medium text-[#e41613] transition-colors hover:bg-[#e41613]/10 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Disable &amp; Revoke
              </button>
            )}
          </div>

          {!isConnected && !previewing && (
            <p className="text-xs text-[#6e6e6e]">
              Connect a wallet (top right) to approve and save this rule on Fuji.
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
