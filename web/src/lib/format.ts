import { BaseError, formatUnits } from "viem";
import { fujiConfig } from "@/config/abis";

const INFINITE_HF_THRESHOLD = 10n ** 24n;

export function shortenAddress(address: string): string {
  if (address.length < 10) return address;
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function getTxUrl(hash: string): string {
  return `${fujiConfig.explorer}/tx/${hash}`;
}

export function getAddressUrl(address: string): string {
  return `${fujiConfig.explorer}/address/${address}`;
}

export function formatUsdBase(value: bigint): string {
  const num = Number(formatUnits(value, 8));
  if (!Number.isFinite(num)) return "$0.00";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatTokenAmount(
  value: bigint,
  decimals: number,
  displayDecimals = 4,
): string {
  const formatted = formatUnits(value, decimals);
  const num = Number(formatted);
  if (!Number.isFinite(num)) return "0";
  if (num > 0 && num < 10 ** -displayDecimals) {
    return `<${(10 ** -displayDecimals).toFixed(displayDecimals)}`;
  }
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: displayDecimals,
  }).format(num);
}

export function formatHealthFactor(hf: bigint): string {
  if (hf >= INFINITE_HF_THRESHOLD) return "∞";
  const num = Number(formatUnits(hf, 18));
  if (!Number.isFinite(num)) return "—";
  return num.toFixed(2);
}

export type HealthTone = "green" | "amber" | "red";

export function getHealthFactorTone(hf: bigint): HealthTone {
  if (hf >= INFINITE_HF_THRESHOLD) return "green";
  const num = Number(formatUnits(hf, 18));
  if (num >= 1.5) return "green";
  if (num >= 1.2) return "amber";
  return "red";
}

export function getHealthToneClasses(tone: HealthTone): string {
  switch (tone) {
    case "green":
      return "text-emerald-700";
    case "amber":
      return "text-amber-700";
    case "red":
      return "text-[#e41613]";
  }
}

export function formatBpsPercent(bps: number | bigint): string {
  const value = Number(bps) / 100;
  return `${value.toFixed(2)}%`;
}

export function formatBpsRatio(bps: number | bigint): string {
  const value = Number(bps) / 10000;
  return value.toFixed(2);
}

export function parseErrorMessage(error: unknown): string {
  if (error instanceof BaseError) {
    const short = error.shortMessage;
    const cause = error.walk();
    if (
      cause &&
      typeof cause === "object" &&
      "reason" in cause &&
      typeof cause.reason === "string" &&
      cause.reason.length > 0
    ) {
      return cause.reason;
    }
    return short || error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "Transaction failed";
}
