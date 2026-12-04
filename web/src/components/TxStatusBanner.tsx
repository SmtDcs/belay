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
      border: "border-[#d5d5d5]",
      bg: "bg-[#f7f7f7]",
      dot: "bg-[#2b2b2b] animate-pulse",
      title: "text-[#2b2b2b]",
    },
    awaiting_wallet: {
      border: "border-amber-400",
      bg: "bg-amber-50",
      dot: "bg-amber-600 animate-pulse",
      title: "text-amber-950",
    },
    pending: {
      border: "border-[#2b2b2b]/40",
      bg: "bg-[#f2f2f2]",
      dot: "bg-[#2b2b2b] animate-pulse",
      title: "text-[#2b2b2b]",
    },
    confirmed: {
      border: "border-emerald-500/60",
      bg: "bg-emerald-50",
      dot: "bg-emerald-600",
      title: "text-emerald-950",
    },
    failed: {
      border: "border-[#e41613]/60",
      bg: "bg-[#e41613]/5",
      dot: "bg-[#e41613]",
      title: "text-[#e41613]",
    },
  };

  const tone = toneMap[status.phase];

  return (
    <div
      className={`mt-3 rounded-lg border px-3.5 py-2.5 text-xs ${tone.border} ${tone.bg}`}
      role="status"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-2.5">
          <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${tone.dot}`} />
          <div className="min-w-0 space-y-1">
            <p className={`font-medium ${tone.title}`}>{status.label}</p>
            {status.hash && (
              <p className="text-[#6e6e6e]">
                Tx:{" "}
                <a
                  href={getTxUrl(status.hash)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-[#2b2b2b] underline decoration-[#d5d5d5] underline-offset-2 hover:decoration-[#e41613]"
                >
                  {shortenAddress(status.hash)} ↗
                </a>
              </p>
            )}
            {status.error && (
              <p className="break-words text-[#e41613]">{status.error}</p>
            )}
          </div>
        </div>
        {onDismiss &&
          (status.phase === "confirmed" || status.phase === "failed") && (
            <button
              type="button"
              onClick={onDismiss}
              className="shrink-0 text-[#6e6e6e] hover:text-[#2b2b2b]"
              aria-label="Dismiss status"
            >
              ✕
            </button>
          )}
      </div>
    </div>
  );
}
