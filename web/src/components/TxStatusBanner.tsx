"use client";

import { getTxUrl, shortenAddress } from "@/lib/format";

export type TxPhase =
  | "idle"
  | "simulating"
  | "awaiting_wallet"
  | "pending"
  | "confirmed"
  | "failed";

export interface TxStatusState {
  phase: TxPhase;
  label: string;
  hash?: `0x${string}`;
  error?: string;
}

export function TxStatusBanner({
  status,
  onDismiss,
}: {
  status: TxStatusState;
  onDismiss?: () => void;
}) {
  if (status.phase === "idle") return null;

  const toneMap: Record<
    Exclude<TxPhase, "idle">,
    { border: string; bg: string; dot: string; title: string }
  > = {
    simulating: {
      border: "border-zinc-700/80",
      bg: "bg-zinc-900/90",
      dot: "bg-sky-400 animate-pulse",
      title: "text-zinc-200",
    },
    awaiting_wallet: {
      border: "border-amber-500/40",
      bg: "bg-amber-950/30",
      dot: "bg-amber-400 animate-pulse",
      title: "text-amber-200",
    },
    pending: {
      border: "border-sky-500/40",
      bg: "bg-sky-950/30",
      dot: "bg-sky-400 animate-pulse",
      title: "text-sky-200",
    },
    confirmed: {
      border: "border-emerald-500/40",
      bg: "bg-emerald-950/30",
      dot: "bg-emerald-400",
      title: "text-emerald-200",
    },
    failed: {
      border: "border-rose-500/40",
      bg: "bg-rose-950/30",
      dot: "bg-rose-400",
      title: "text-rose-200",
    },
  };

  const tone = toneMap[status.phase];

  return (
    <div
      className={`mt-3 rounded-lg border px-3.5 py-2.5 text-xs ${tone.border} ${tone.bg}`}
      role="status"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${tone.dot}`} />
          <div className="min-w-0 space-y-1">
            <p className={`font-medium ${tone.title}`}>{status.label}</p>
            {status.hash && (
              <p className="text-zinc-400">
                Tx:{" "}
                <a
                  href={getTxUrl(status.hash)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-zinc-200 underline decoration-zinc-600 underline-offset-2 hover:text-white"
                >
                  {shortenAddress(status.hash)} ↗
                </a>
              </p>
            )}
            {status.error && (
              <p className="break-words text-rose-300/90">{status.error}</p>
            )}
          </div>
        </div>
        {onDismiss &&
          (status.phase === "confirmed" || status.phase === "failed") && (
            <button
              type="button"
              onClick={onDismiss}
              className="shrink-0 text-zinc-400 hover:text-zinc-200"
              aria-label="Dismiss status"
            >
              ✕
            </button>
          )}
      </div>
    </div>
  );
}
