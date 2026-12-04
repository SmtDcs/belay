"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { WordFillText } from "@/components/motion/WordFillText";

const INITIAL_COLLATERAL_USD = 10_000;
const INITIAL_DEBT_USD = 6_800;
const LT = 0.86; // Aave V3 WAVAX liquidation threshold
const TRIGGER_HF = 1.2;
const TARGET_HF = 1.45;
const TARGET_AIM = 1.4475; // 25 bps aim buffer matching RescueBid.sol
const MIN_BONUS = 0.005;
const MAX_BONUS = 0.02;

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function SimulatorSection() {
  const [dropPct, setDropPct] = useState(12);

  const sim = useMemo(() => {
    const collateral = INITIAL_COLLATERAL_USD * (1 - dropPct / 100);
    const debt = INITIAL_DEBT_USD;
    const hfBefore = (collateral * LT) / debt;

    if (hfBefore >= TRIGGER_HF) {
      return {
        mode: "standby" as const,
        collateral,
        hfBefore,
        hfAfter: hfBefore,
        bonusPct: 0,
        repaid: 0,
        belayCost: 0,
        aaveCost: 0,
        saved: 0,
      };
    }

    const t = clamp((TRIGGER_HF - hfBefore) / (TRIGGER_HF - 1.0), 0, 1);
    const bonus = MIN_BONUS + t * (MAX_BONUS - MIN_BONUS);
    const improveLimit = (1 + bonus) * LT;

    // Must satisfy RescueBid.sol health-improvement invariant
    if (hfBefore <= improveLimit) {
      const aaveRepay = debt * 0.5;
      return {
        mode: "liquidated" as const,
        collateral,
        hfBefore,
        hfAfter: hfBefore,
        bonusPct: bonus * 100,
        repaid: 0,
        belayCost: 0,
        aaveCost: aaveRepay * 0.05,
        saved: 0,
      };
    }

    const denom = TARGET_AIM - improveLimit;
    const rawRepay = (TARGET_AIM * debt - collateral * LT) / denom;
    const repaid = clamp(rawRepay, 0, debt);
    const seized = repaid * (1 + bonus);
    const collAfter = Math.max(0, collateral - seized);
    const debtAfter = Math.max(0, debt - repaid);
    const hfAfter = debtAfter > 0 ? (collAfter * LT) / debtAfter : 99;

    if (hfAfter < 1.0) {
      const aaveRepay = debt * 0.5;
      return {
        mode: "liquidated" as const,
        collateral,
        hfBefore,
        hfAfter: hfBefore,
        bonusPct: bonus * 100,
        repaid: 0,
        belayCost: 0,
        aaveCost: aaveRepay * 0.05,
        saved: 0,
      };
    }

    const belayCost = repaid * bonus;
    const aaveCost = repaid * 0.05;

    return {
      mode: "rescued" as const,
      collateral,
      hfBefore,
      hfAfter,
      bonusPct: bonus * 100,
      repaid,
      belayCost,
      aaveCost,
      saved: Math.max(0, aaveCost - belayCost),
    };
  }, [dropPct]);

  const toTrackPct = (hf: number) =>
    `${clamp(((hf - 0.8) / (1.6 - 0.8)) * 100, 0, 100)}%`;

  return (
    <section
      id="simulator"
      className="relative z-10 scroll-mt-20 bg-white px-5 py-24 sm:px-10 sm:py-36"
    >
      <div className="mx-auto max-w-[1320px]">
        <div className="mx-auto max-w-4xl space-y-5 text-center">
          <p className="text-[13px] font-medium tracking-[-0.01em] text-[#6e6e6e]">
            Interactive simulator
          </p>
          <WordFillText
            as="h2"
            text="Test an AVAX price drop with Belay"
            highlight="Belay"
            className="text-[clamp(2rem,4.4vw,4.25rem)] font-medium leading-[0.98] tracking-[-0.04em]"
          />
          <p className="mx-auto max-w-xl text-[15px] leading-relaxed text-[#6e6e6e]">
            Illustrative Aave V3 position: $10,000 WAVAX collateral, $6,800 USDC
            debt, 86% liquidation threshold, rule trigger 1.20 / target 1.45.
          </p>
        </div>

        <div className="mx-auto mt-14 max-w-5xl border border-[#d5d5d5] bg-[#f7f7f7]">
          {/* Slider header */}
          <div className="flex flex-col justify-between gap-6 border-b border-[#d5d5d5] p-6 sm:flex-row sm:items-end sm:p-8">
            <div className="space-y-1.5">
              <label
                htmlFor="avax-drop-slider"
                className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#6e6e6e]"
              >
                Simulated AVAX price drop
              </label>
              <p className="font-serif text-4xl leading-none tracking-[-0.03em] text-[#2b2b2b] tabular-nums sm:text-5xl">
                {dropPct === 0 ? "0%" : `−${dropPct}%`}
              </p>
            </div>

            <div className="w-full max-w-md space-y-2">
              <div className="relative flex h-6 items-center">
                <div className="h-[2px] w-full bg-[#d5d5d5]">
                  <div
                    className="h-full bg-[#e41613]"
                    style={{ width: `${(dropPct / 40) * 100}%` }}
                  />
                </div>
                <input
                  id="avax-drop-slider"
                  type="range"
                  min={0}
                  max={40}
                  step={1}
                  value={dropPct}
                  onChange={(e) => setDropPct(Number(e.target.value))}
                  aria-label="Simulated AVAX price drop percentage"
                  className="belay-slider absolute inset-0 w-full"
                />
              </div>
              <div className="flex justify-between font-mono text-[11px] text-[#6e6e6e]">
                <span>0%</span>
                <span>−10%</span>
                <span>−20%</span>
                <span>−30%</span>
                <span>−40%</span>
              </div>
            </div>
          </div>

          {/* Health factor bar */}
          <div className="border-b border-[#d5d5d5] bg-white px-6 py-6 sm:px-8">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-mono uppercase tracking-[0.06em] text-[#6e6e6e]">
                Health factor scale (0.80 – 1.60)
              </span>
              <div className="flex flex-wrap items-center gap-4 font-mono text-xs">
                <span className="text-[#6e6e6e]">
                  Without Belay:{" "}
                  <strong
                    className={
                      sim.hfBefore < 1.0
                        ? "text-[#e41613]"
                        : "text-[#2b2b2b]"
                    }
                  >
                    {sim.hfBefore.toFixed(2)}
                  </strong>
                </span>
                <span className="text-[#2b2b2b]">
                  With Belay:{" "}
                  <strong className="text-[#2b2b2b]">
                    {sim.hfAfter.toFixed(2)}
                  </strong>
                </span>
              </div>
            </div>

            <div className="relative mt-5 h-2 w-full bg-[#e5e5e5]">
              {/* Liquidation region < 1.00 */}
              <div
                className="absolute inset-y-0 left-0 bg-[#e41613]/25"
                style={{ width: toTrackPct(1.0) }}
              />
              {/* 1.00 and 1.20 tick marks */}
              <div
                className="absolute -top-1.5 bottom-[-6px] w-px bg-[#e41613]"
                style={{ left: toTrackPct(1.0) }}
              />
              <div
                className="absolute -top-1.5 bottom-[-6px] w-px bg-[#2b2b2b]/50"
                style={{ left: toTrackPct(TRIGGER_HF) }}
              />
              {/* Before marker */}
              <div
                title={`Without Belay: ${sim.hfBefore.toFixed(2)}`}
                className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 border border-[#2b2b2b] bg-white transition-all duration-300"
                style={{ left: toTrackPct(sim.hfBefore) }}
              />
              {/* After marker */}
              <div
                title={`With Belay: ${sim.hfAfter.toFixed(2)}`}
                className={`absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 transition-all duration-300 ${
                  sim.mode === "liquidated" ? "bg-[#e41613]" : "bg-[#2b2b2b]"
                }`}
                style={{ left: toTrackPct(sim.hfAfter) }}
              />
            </div>

            <div className="relative mt-3 h-4 font-mono text-[10px] text-[#6e6e6e]">
              <span className="absolute left-0">0.80</span>
              <span
                className="absolute -translate-x-1/2 text-[#e41613]"
                style={{ left: toTrackPct(1.0) }}
              >
                1.00 LIQ
              </span>
              <span
                className="absolute -translate-x-1/2 text-[#2b2b2b]"
                style={{ left: toTrackPct(TRIGGER_HF) }}
              >
                1.20 TRIGGER
              </span>
              <span className="absolute right-0">1.60</span>
            </div>
          </div>

          {/* 3 Architectural result cells */}
          <div className="grid grid-cols-1 divide-y divide-[#d5d5d5] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="p-6 sm:p-7">
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#6e6e6e]">
                Outcome
              </p>
              <p className="mt-3 font-serif text-4xl leading-none tracking-[-0.03em] text-[#e41613] tabular-nums">
                {sim.mode === "standby"
                  ? "Standby"
                  : sim.mode === "rescued"
                    ? `${sim.bonusPct.toFixed(2)}%`
                    : "Liquidated"}
              </p>
              <p className="mt-2 text-xs text-[#6e6e6e]">
                {sim.mode === "standby"
                  ? `HF ${sim.hfBefore.toFixed(2)} is above your 1.20 trigger`
                  : sim.mode === "rescued"
                    ? `Keeper rescues at ${sim.bonusPct.toFixed(2)}% bonus → HF ${sim.hfAfter.toFixed(2)}`
                    : "Drop pushed straight past the insolvency floor; Aave liquidates"}
              </p>
            </div>

            <div className="p-6 sm:p-7">
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#6e6e6e]">
                Debt repaid by keeper
              </p>
              <p className="mt-3 font-serif text-4xl leading-none tracking-[-0.03em] text-[#2b2b2b] tabular-nums">
                ${Math.round(sim.repaid).toLocaleString("en-US")}
              </p>
              <p className="mt-2 text-xs text-[#6e6e6e]">
                {sim.mode === "rescued"
                  ? `Targets ${TARGET_HF.toFixed(2)} HF with $${Math.round(INITIAL_DEBT_USD - sim.repaid).toLocaleString("en-US")} debt still open`
                  : sim.mode === "standby"
                    ? "No repayment required yet"
                    : "Belay steps aside below the health-improvement floor"}
              </p>
            </div>

            <div className="p-6 sm:p-7">
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#6e6e6e]">
                Cost vs Aave 5% penalty
              </p>
              <p className="mt-3 font-serif text-4xl leading-none tracking-[-0.03em] text-[#2b2b2b] tabular-nums">
                {sim.mode === "rescued"
                  ? `$${Math.round(sim.belayCost).toLocaleString("en-US")}`
                  : sim.mode === "liquidated"
                    ? `$${Math.round(sim.aaveCost).toLocaleString("en-US")}`
                    : "$0"}
              </p>
              <p className="mt-2 text-xs text-[#6e6e6e]">
                {sim.mode === "rescued"
                  ? `Aave 5% would cost $${Math.round(sim.aaveCost).toLocaleString("en-US")} (saves $${Math.round(sim.saved).toLocaleString("en-US")})`
                  : sim.mode === "liquidated"
                    ? "5% Aave liquidation penalty on 50% of debt"
                    : "Position remains healthy"}
              </p>
            </div>
          </div>
        </div>

        <div className="mx-auto mt-8 flex max-w-5xl justify-end">
          <Link href="/app" className="belay-link text-[14px]">
            Try it on Avalanche Fuji
          </Link>
        </div>
      </div>
    </section>
  );
}
