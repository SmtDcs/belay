"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";

const SNOWTRACE_TX_URL =
  "https://testnet.snowtrace.io/tx/0x0e79bb39ec4e29cd00bff2f90cf0358ee161538e381dcdbd452518b7ae757af2";

interface ChapterSpec {
  key: string;
  value: string;
}

interface Chapter {
  id: string;
  step: string;
  tabLabel: string;
  kicker: string;
  title: string;
  description: string;
  linkLabel: string;
  linkHref: string;
  external: boolean;
  specs: readonly ChapterSpec[];
  range: readonly [number, number];
  jumpP: number;
}

const CHAPTERS: readonly Chapter[] = [
  {
    id: "rule",
    step: "01",
    tabLabel: "Set Guardrail",
    kicker: "STAGE 01 · RULE & CAP",
    title: "Set your guardrail",
    description:
      "Approve a strictly bounded aWAVAX allowance and define your trigger, target health factor, and keeper reward band. Your Aave position never leaves your wallet.",
    linkLabel: "Configure protection",
    linkHref: "/app",
    external: false,
    specs: [
      { key: "Collateral", value: "aWAVAX (Aave V3)" },
      { key: "Debt", value: "Circle USDC" },
      { key: "Trigger HF", value: "1.20" },
      { key: "Target HF", value: "1.45" },
    ],
    range: [0, 0.25],
    jumpP: 0.11,
  },
  {
    id: "drop",
    step: "02",
    tabLabel: "Price Drops",
    kicker: "STAGE 02 · ORACLE TRIGGER",
    title: "AVAX falls past trigger",
    description:
      "Chainlink marks AVAX lower and your health factor crosses 1.20. Belay arms automatically well above Aave's 1.00 cliff where liquidators slash 5.00%.",
    linkLabel: "Test in simulator",
    linkHref: "#simulator",
    external: false,
    specs: [
      { key: "Oracle", value: "Chainlink AVAX/USD" },
      { key: "Trigger crossed", value: "HF < 1.20" },
      { key: "Aave liquidation", value: "HF < 1.00" },
      { key: "Penalty avoided", value: "5.00%" },
    ],
    range: [0.25, 0.5],
    jumpP: 0.38,
  },
  {
    id: "auction",
    step: "03",
    tabLabel: "Keeper Auction",
    kicker: "STAGE 03 · REVERSE DUTCH BID",
    title: "Keepers bid down the cost",
    description:
      "The keeper reward starts at 0.50% at trigger 1.20 and rises linearly toward 2.00% near 1.00. Competing keepers settle early at 1.23%, saving 3.77% versus liquidation.",
    linkLabel: "Open keeper desk",
    linkHref: "/app",
    external: false,
    specs: [
      { key: "Auction curve", value: "Reverse Dutch" },
      { key: "Bonus range", value: "0.50% → 2.00%" },
      { key: "Winning bid", value: "1.23%" },
      { key: "Overshoot guard", value: "Target + 1%" },
    ],
    range: [0.5, 0.75],
    jumpP: 0.63,
  },
  {
    id: "proof",
    step: "04",
    tabLabel: "Atomic Rescue",
    kicker: "STAGE 04 · VERIFIED ON FUJI",
    title: "One atomic rescue",
    description:
      "In a single zero-custody transaction on Avalanche Fuji, the keeper repays 0.737621 USDC, receives bounded aWAVAX + 1.23%, and restores HF from 1.1026 to 1.4474.",
    linkLabel: "View Fuji tx on Snowtrace ↗",
    linkHref: SNOWTRACE_TX_URL,
    external: true,
    specs: [
      { key: "Repaid", value: "0.737621 USDC" },
      { key: "Keeper bonus", value: "1.23% (saves 3.77%)" },
      { key: "Health factor", value: "1.1026 → 1.4474" },
      { key: "Fuji tx hash", value: "0x0e79…7af2" },
    ],
    range: [0.75, 1.0],
    jumpP: 0.89,
  },
];

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / Math.max(1e-5, e1 - e0));
  return t * t * (3 - 2 * t);
}

function getChapterMotion(
  p: number,
  index: number,
): { weight: number; textWeight: number; localP: number } {
  const [start, end] = CHAPTERS[index].range;
  const span = Math.max(1e-5, end - start);
  const localP = clamp01((p - start) / span);

  // Scene crossfade (brief soft blend without muddy text stacking)
  let enter = 1;
  if (index > 0) {
    enter = smoothstep(start - 0.02, start + 0.035, p);
  }
  let exit = 1;
  if (index < CHAPTERS.length - 1) {
    exit = 1 - smoothstep(end - 0.035, end + 0.02, p);
  }

  // Left narrative text sequential fade (zero simultaneous overlap)
  let textEnter = 1;
  if (index > 0) {
    textEnter = smoothstep(start + 0.006, start + 0.052, p);
  }
  let textExit = 1;
  if (index < CHAPTERS.length - 1) {
    textExit = 1 - smoothstep(end - 0.052, end - 0.006, p);
  }

  return {
    weight: clamp01(Math.min(enter, exit)),
    textWeight: clamp01(Math.min(textEnter, textExit)),
    localP,
  };
}

function computeTelemetry(p: number): {
  avaxPrice: number;
  hf: number;
  statusLabel: string;
  statusTone: "neutral" | "crimson" | "emerald";
} {
  if (p < 0.25) {
    const t = smoothstep(0.0, 0.24, p);
    return {
      avaxPrice: 27.1,
      hf: 1.45,
      statusLabel: t > 0.35 ? "ARMED" : "RULE DRAFT",
      statusTone: "neutral",
    };
  }
  if (p < 0.5) {
    const t = smoothstep(0.27, 0.48, p);
    const avaxPrice = lerp(27.1, 20.6, t);
    const hf = lerp(1.45, 1.1026, t);
    return {
      avaxPrice,
      hf,
      statusLabel: hf < 1.2 ? "TRIGGERED · HF < 1.20" : "PRICE FALLING",
      statusTone: hf < 1.2 ? "crimson" : "neutral",
    };
  }
  if (p < 0.75) {
    const t = smoothstep(0.515, 0.69, p);
    const bonus = lerp(0.5, 1.23, t);
    return {
      avaxPrice: 20.6,
      hf: 1.1026,
      statusLabel: t >= 0.99 ? "AUCTION · 1.23% WON" : `AUCTION · ${bonus.toFixed(2)}% BID`,
      statusTone: "crimson",
    };
  }
  const t = smoothstep(0.76, 0.91, p);
  const hf = lerp(1.1026, 1.4474, t);
  return {
    avaxPrice: 20.6,
    hf,
    statusLabel: t > 0.8 ? "RESCUED · TARGET RESTORED" : "SETTLING ATOMIC TX",
    statusTone: t > 0.8 ? "emerald" : "crimson",
  };
}

function hfToGaugeY(hf: number): number {
  // Maps HF 1.55 (top y=74) down to HF 0.95 (bottom y=322)
  const norm = clamp01((1.55 - hf) / (1.55 - 0.95));
  return 74 + norm * 248;
}

function HealthFactorGauge({
  hf,
  uid,
  highlightTone,
}: {
  hf: number;
  uid: string;
  highlightTone: "neutral" | "crimson" | "emerald";
}) {
  const markerY = hfToGaugeY(hf);
  const triggerY = hfToGaugeY(1.2);
  const targetY = hfToGaugeY(1.45);
  const liqY = hfToGaugeY(1.0);
  const accent =
    highlightTone === "emerald"
      ? "#166534"
      : highlightTone === "crimson"
        ? "#e41613"
        : "#2b2b2b";

  return (
    <g>
      {/* Right-hand rail container */}
      <rect
        x="568"
        y="34"
        width="126"
        height="322"
        rx="2"
        fill="#f7f7f7"
        stroke="#2b2b2b"
        strokeOpacity="0.14"
      />
      <text
        x="582"
        y="55"
        fontSize="10"
        fontWeight="700"
        letterSpacing="0.08em"
        fill="#6e6e6e"
        className="font-mono"
      >
        HF GAUGE
      </text>

      {/* Safe band 1.55 -> 1.20 */}
      <rect
        x="592"
        y={74}
        width="10"
        height={triggerY - 74}
        fill="#e5e5e5"
      />
      {/* Guarded rescue band 1.20 -> 1.00 */}
      <rect
        x="592"
        y={triggerY}
        width="10"
        height={liqY - triggerY}
        fill="#e41613"
        fillOpacity="0.18"
      />
      {/* Liquidation cliff < 1.00 */}
      <rect
        x="592"
        y={liqY}
        width="10"
        height={322 - liqY}
        fill={`url(#${uid}-hatch)`}
      />

      {/* Target 1.45 line */}
      <line
        x1="586"
        y1={targetY}
        x2="684"
        y2={targetY}
        stroke="#2b2b2b"
        strokeOpacity="0.3"
        strokeDasharray="2 3"
      />
      <text
        x="612"
        y={targetY - 4}
        fontSize="10"
        fill="#6e6e6e"
        className="font-mono"
      >
        1.45 TARGET
      </text>

      {/* Trigger 1.20 line */}
      <line
        x1="586"
        y1={triggerY}
        x2="684"
        y2={triggerY}
        stroke="#e41613"
        strokeOpacity="0.7"
        strokeDasharray="3 3"
      />
      <text
        x="612"
        y={triggerY - 4}
        fontSize="10"
        fontWeight="600"
        fill="#e41613"
        className="font-mono"
      >
        1.20 TRIGGER
      </text>

      {/* Liq 1.00 line */}
      <line
        x1="586"
        y1={liqY}
        x2="684"
        y2={liqY}
        stroke="#e41613"
        strokeWidth="1.25"
      />
      <text
        x="612"
        y={liqY - 4}
        fontSize="10"
        fontWeight="700"
        fill="#e41613"
        className="font-mono"
      >
        1.00 LIQ −5%
      </text>

      {/* Live HF needle */}
      <line
        x1="582"
        y1={markerY}
        x2="612"
        y2={markerY}
        stroke={accent}
        strokeWidth="2"
      />
      <circle cx="597" cy={markerY} r="4.5" fill={accent} />
      <rect
        x="614"
        y={markerY - 12}
        width="72"
        height="24"
        rx="2"
        fill={accent}
      />
      <text
        x="650"
        y={markerY + 4}
        textAnchor="middle"
        fontSize="11"
        fontWeight="700"
        fill="#ffffff"
        className="font-mono"
      >
        {Math.abs(hf - 1.45) < 0.0005 ? "1.45" : hf.toFixed(4)}
      </text>
    </g>
  );
}

function SceneRuleCap({ localP, uid }: { localP: number; uid: string }) {
  const linkProgress = smoothstep(0.12, 0.72, localP);
  const cardGlow = smoothstep(0.35, 0.85, localP);
  const pulseX = lerp(246, 316, (localP * 1.35) % 1);

  return (
    <g>
      <text
        x="28"
        y="48"
        fontSize="11"
        fontWeight="700"
        letterSpacing="0.08em"
        fill="#6e6e6e"
        className="font-mono"
      >
        NON-CUSTODIAL RULE AUTHORIZATION
      </text>

      {/* Left card: Borrower Wallet */}
      <rect
        x="28"
        y="76"
        width="216"
        height="252"
        rx="2"
        fill="#f7f7f7"
        stroke="#2b2b2b"
        strokeOpacity="0.22"
      />
      <text
        x="46"
        y="104"
        fontSize="10"
        fontWeight="700"
        letterSpacing="0.08em"
        fill="#6e6e6e"
        className="font-mono"
      >
        BORROWER WALLET
      </text>
      <text
        x="46"
        y="130"
        fontSize="17"
        fontWeight="600"
        fill="#2b2b2b"
        className="font-sans"
      >
        Aave V3 Position
      </text>

      <line x1="46" y1="146" x2="226" y2="146" stroke="#2b2b2b" strokeOpacity="0.12" />

      <text x="46" y="172" fontSize="10" fill="#6e6e6e" className="font-mono">
        COLLATERAL
      </text>
      <text x="46" y="191" fontSize="14" fontWeight="600" fill="#2b2b2b" className="font-sans">
        aWAVAX Supplied
      </text>

      <text x="46" y="224" fontSize="10" fill="#6e6e6e" className="font-mono">
        OPEN DEBT
      </text>
      <text x="46" y="243" fontSize="14" fontWeight="600" fill="#2b2b2b" className="font-sans">
        Circle USDC
      </text>

      <rect
        x="46"
        y="274"
        width="180"
        height="34"
        rx="2"
        fill="#ffffff"
        stroke="#166534"
        strokeOpacity="0.45"
      />
      <text
        x="136"
        y="295"
        textAnchor="middle"
        fontSize="11"
        fontWeight="600"
        fill="#166534"
        className="font-mono"
      >
        ZERO CUSTODY · YOUR KEYS
      </text>

      {/* Connecting bounded cap line */}
      <line
        x1="244"
        y1="202"
        x2="318"
        y2="202"
        stroke="#2b2b2b"
        strokeOpacity="0.2"
        strokeWidth="2"
      />
      <line
        x1="244"
        y1="202"
        x2={lerp(244, 318, linkProgress)}
        y2="202"
        stroke="#e41613"
        strokeWidth="2.5"
      />
      {linkProgress > 0.15 && (
        <circle cx={pulseX} cy="202" r="4" fill="#e41613" />
      )}
      <text
        x="281"
        y="187"
        textAnchor="middle"
        fontSize="9.5"
        fontWeight="700"
        fill="#6e6e6e"
        className="font-mono"
      >
        BOUNDED CAP
      </text>

      {/* Middle card: RescueBid.sol Rule */}
      <rect
        x="318"
        y="76"
        width="224"
        height="252"
        rx="2"
        fill="#ffffff"
        stroke={cardGlow > 0.5 ? "#2b2b2b" : "#2b2b2b"}
        strokeOpacity={lerp(0.2, 0.85, cardGlow)}
        strokeWidth="1.25"
      />
      <rect x="318" y="76" width="224" height="4" fill="#e41613" />
      <text
        x="336"
        y="104"
        fontSize="10"
        fontWeight="700"
        letterSpacing="0.08em"
        fill="#e41613"
        className="font-mono"
      >
        RESCUEBID.SOL RULE
      </text>
      <text
        x="336"
        y="130"
        fontSize="17"
        fontWeight="600"
        fill="#2b2b2b"
        className="font-sans"
      >
        Strict Execution Bounds
      </text>

      {/* Parameter rows lighting up */}
      {[
        { label: "TRIGGER HF", val: "1.20", y: 158, threshold: 0.25 },
        { label: "TARGET HF", val: "1.45", y: 204, threshold: 0.45 },
        { label: "BONUS CAP", val: "0.50% – 2.00%", y: 250, threshold: 0.65 },
      ].map((row) => {
        const lit = smoothstep(row.threshold - 0.12, row.threshold + 0.12, localP);
        return (
          <g key={row.label}>
            <rect
              x="336"
              y={row.y}
              width="188"
              height="36"
              rx="2"
              fill={lit > 0.5 ? "#f7f7f7" : "#fafafa"}
              stroke="#2b2b2b"
              strokeOpacity={lerp(0.1, 0.28, lit)}
            />
            <text
              x="348"
              y={row.y + 22}
              fontSize="10"
              fontWeight="600"
              fill="#6e6e6e"
              className="font-mono"
            >
              {row.label}
            </text>
            <text
              x="512"
              y={row.y + 22}
              textAnchor="end"
              fontSize="12"
              fontWeight="700"
              fill="#2b2b2b"
              className="font-mono"
            >
              {row.val}
            </text>
          </g>
        );
      })}

      <text
        x="336"
        y="311"
        fontSize="10.5"
        fill="#6e6e6e"
        className="font-sans"
      >
        Revocable any block · Zero admin keys
      </text>

      <HealthFactorGauge hf={1.45} uid={uid} highlightTone="neutral" />
    </g>
  );
}

function ScenePriceDrop({ localP, uid }: { localP: number; uid: string }) {
  const dropProgress = smoothstep(0.08, 0.85, localP);
  const hf = lerp(1.45, 1.1026, dropProgress);
  const triggerCrossed = smoothstep(0.45, 0.62, dropProgress);

  // Curve points inside chart area x: [36..536], y: [82..326]
  const startX = 52;
  const startY = hfToGaugeY(1.45);
  const midX = 278;
  const midY = hfToGaugeY(1.2);
  const endX = 486;
  const endY = hfToGaugeY(1.1026);
  const crashX = 532;
  const crashY = hfToGaugeY(0.95);

  const curX =
    dropProgress < 0.52
      ? lerp(startX, midX, dropProgress / 0.52)
      : lerp(midX, endX, (dropProgress - 0.52) / 0.48);
  const curY =
    dropProgress < 0.52
      ? lerp(startY, midY, dropProgress / 0.52)
      : lerp(midY, endY, (dropProgress - 0.52) / 0.48);

  const triggerY = hfToGaugeY(1.2);
  const liqY = hfToGaugeY(1.0);

  return (
    <g>
      <text
        x="28"
        y="48"
        fontSize="11"
        fontWeight="700"
        letterSpacing="0.08em"
        fill="#6e6e6e"
        className="font-mono"
      >
        AVAX MARKET DOWNTURN · EARLY GUARDRAIL
      </text>

      {/* Chart background frame */}
      <rect
        x="28"
        y="66"
        width="516"
        height="274"
        rx="2"
        fill="#ffffff"
        stroke="#2b2b2b"
        strokeOpacity="0.14"
      />

      {/* Danger cliff shading below 1.00 */}
      <rect
        x="28"
        y={liqY}
        width="516"
        height={340 - liqY}
        fill={`url(#${uid}-hatch)`}
      />

      {/* Trigger 1.20 threshold */}
      <line
        x1="28"
        y1={triggerY}
        x2="544"
        y2={triggerY}
        stroke="#e41613"
        strokeOpacity="0.7"
        strokeDasharray="4 4"
      />
      <text
        x="42"
        y={triggerY - 8}
        fontSize="10.5"
        fontWeight="700"
        fill="#e41613"
        className="font-mono"
      >
        1.20 BELAY TRIGGER
      </text>

      {/* Aave 1.00 liquidation threshold */}
      <line
        x1="28"
        y1={liqY}
        x2="544"
        y2={liqY}
        stroke="#e41613"
        strokeWidth="1.5"
      />
      <text
        x="42"
        y={liqY - 8}
        fontSize="10.5"
        fontWeight="700"
        fill="#e41613"
        className="font-mono"
      >
        1.00 AAVE LIQUIDATION CLIFF (−5.00% PENALTY)
      </text>

      {/* Without Belay projected liquidation path */}
      <path
        d={`M ${endX} ${endY} L ${crashX} ${crashY}`}
        stroke="#e41613"
        strokeOpacity="0.45"
        strokeWidth="2"
        strokeDasharray="4 4"
        fill="none"
      />
      <text
        x="526"
        y={crashY + 14}
        textAnchor="end"
        fontSize="9.5"
        fontWeight="600"
        fill="#e41613"
        className="font-mono"
      >
        WITHOUT BELAY (−5% SLASH)
      </text>

      {/* Faint reference track */}
      <path
        d={`M ${startX} ${startY} L ${midX} ${midY} L ${endX} ${endY}`}
        stroke="#2b2b2b"
        strokeOpacity="0.16"
        strokeWidth="2"
        fill="none"
      />

      {/* Active falling HF line */}
      <path
        d={
          dropProgress < 0.52
            ? `M ${startX} ${startY} L ${curX} ${curY}`
            : `M ${startX} ${startY} L ${midX} ${midY} L ${curX} ${curY}`
        }
        stroke="#2b2b2b"
        strokeWidth="3"
        fill="none"
      />

      {/* Start label */}
      <circle cx={startX} cy={startY} r="4.5" fill="#2b2b2b" />
      <text
        x={startX + 10}
        y={startY - 6}
        fontSize="11"
        fontWeight="600"
        fill="#2b2b2b"
        className="font-mono"
      >
        HF 1.45 ($27.10 AVAX)
      </text>

      {/* Trigger crossing pulse */}
      {triggerCrossed > 0.05 && (
        <g opacity={triggerCrossed}>
          <circle
            cx={midX}
            cy={midY}
            r={lerp(6, 15, triggerCrossed)}
            fill="#e41613"
            fillOpacity={0.2}
          />
          <circle cx={midX} cy={midY} r="5" fill="#e41613" />
          <rect
            x={midX + 12}
            y={midY - 26}
            width="144"
            height="22"
            rx="2"
            fill="#e41613"
          />
          <text
            x={midX + 84}
            y={midY - 11}
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fill="#ffffff"
            className="font-mono"
          >
            TRIGGERED · HF 1.20
          </text>
        </g>
      )}

      {/* Live cursor */}
      <circle
        cx={curX}
        cy={curY}
        r="6"
        fill={hf < 1.2 ? "#e41613" : "#2b2b2b"}
        stroke="#ffffff"
        strokeWidth="2"
      />
      {dropProgress > 0.72 && (
        <g opacity={smoothstep(0.72, 0.9, dropProgress)}>
          <rect
            x={curX - 108}
            y={curY + 12}
            width="124"
            height="22"
            rx="2"
            fill="#2b2b2b"
          />
          <text
            x={curX - 46}
            y={curY + 27}
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fill="#ffffff"
            className="font-mono"
          >
            HF 1.1026 · SAFE
          </text>
        </g>
      )}

      <HealthFactorGauge
        hf={hf}
        uid={uid}
        highlightTone={hf < 1.2 ? "crimson" : "neutral"}
      />
    </g>
  );
}

function SceneKeeperAuction({ localP, uid }: { localP: number; uid: string }) {
  const auctionP = smoothstep(0.06, 0.76, localP);

  // Reverse Dutch curve area x: [68..524], y: [88..316]
  // Y maps Bonus 5.2% (y=88) down to 0.0% (y=316) so top label sits cleanly above 5.00% line
  const bonusToY = (b: number) => 316 - (b / 5.2) * (316 - 88);
  const startX = 82; // HF 1.20
  const endX = 504; // HF 1.00
  const startY = bonusToY(0.5);
  const endY = bonusToY(2.0);
  const aaveY = bonusToY(5.0);

  // Winning bid executed at HF 1.1026 => (1.20 - 1.1026) / 0.20 = 0.487 of ramp => 1.23% bonus
  const winT = 0.487;
  const cursorT = lerp(0.05, winT, auctionP);
  const cursorX = lerp(startX, endX, cursorT);
  const cursorY = lerp(startY, endY, cursorT);
  const currentBonus = lerp(0.5, 2.0, cursorT);
  const locked = smoothstep(0.86, 0.99, auctionP);

  return (
    <g>
      <text
        x="28"
        y="48"
        fontSize="11"
        fontWeight="700"
        letterSpacing="0.08em"
        fill="#6e6e6e"
        className="font-mono"
      >
        REVERSE DUTCH KEEPER AUCTION · FEE COMPARISON
      </text>

      <rect
        x="28"
        y="66"
        width="516"
        height="274"
        rx="2"
        fill="#ffffff"
        stroke="#2b2b2b"
        strokeOpacity="0.14"
      />

      {/* Aave 5.00% penalty ceiling */}
      <line
        x1="68"
        y1={aaveY}
        x2="524"
        y2={aaveY}
        stroke="#e41613"
        strokeWidth="2"
      />
      <text
        x="76"
        y={aaveY - 8}
        fontSize="10.5"
        fontWeight="700"
        fill="#e41613"
        className="font-mono"
      >
        AAVE LIQUIDATION PENALTY: 5.00%
      </text>

      {/* Hatched saved region between 5% line and auction ramp */}
      <polygon
        points={`${startX},${aaveY} ${endX},${aaveY} ${endX},${endY} ${startX},${startY}`}
        fill={`url(#${uid}-saved)`}
      />

      {/* Baseline axis */}
      <line x1="68" y1="316" x2="524" y2="316" stroke="#2b2b2b" strokeOpacity="0.25" />
      <text x="82" y="332" fontSize="10" fill="#6e6e6e" className="font-mono">
        HF 1.20 (0.50%)
      </text>
      <text
        x="504"
        y="332"
        textAnchor="end"
        fontSize="10"
        fill="#6e6e6e"
        className="font-mono"
      >
        HF 1.00 (2.00% MAX)
      </text>

      {/* Full Reverse Dutch curve guide */}
      <line
        x1={startX}
        y1={startY}
        x2={endX}
        y2={endY}
        stroke="#2b2b2b"
        strokeOpacity="0.22"
        strokeWidth="2"
      />

      {/* Traced portion of curve */}
      <line
        x1={startX}
        y1={startY}
        x2={cursorX}
        y2={cursorY}
        stroke="#e41613"
        strokeWidth="3.2"
      />

      {/* Slower competing keeper markers along the later curve */}
      <g opacity={0.45}>
        <circle cx={lerp(startX, endX, 0.7)} cy={lerp(startY, endY, 0.7)} r="3.5" fill="#6e6e6e" />
        <text
          x={lerp(startX, endX, 0.7) + 8}
          y={lerp(startY, endY, 0.7) + 14}
          fontSize="9.5"
          fill="#6e6e6e"
          className="font-mono"
        >
          Keeper 02 (1.55%)
        </text>
        <circle cx={lerp(startX, endX, 0.9)} cy={lerp(startY, endY, 0.9)} r="3.5" fill="#6e6e6e" />
        <text
          x={lerp(startX, endX, 0.9) - 8}
          y={lerp(startY, endY, 0.9) - 10}
          textAnchor="end"
          fontSize="9.5"
          fill="#6e6e6e"
          className="font-mono"
        >
          Keeper 03 (1.85%)
        </text>
      </g>

      {/* Vertical savings bracket at cursor */}
      <line
        x1={cursorX}
        y1={aaveY}
        x2={cursorX}
        y2={cursorY}
        stroke="#166534"
        strokeWidth="1.75"
        strokeDasharray="3 3"
      />
      <rect
        x={cursorX + 10}
        y={(aaveY + cursorY) * 0.5 - 12}
        width="138"
        height="24"
        rx="2"
        fill="#ecfdf5"
        stroke="#166534"
        strokeOpacity="0.45"
      />
      <text
        x={cursorX + 79}
        y={(aaveY + cursorY) * 0.5 + 4}
        textAnchor="middle"
        fontSize="10"
        fontWeight="700"
        fill="#166534"
        className="font-mono"
      >
        SAVES {(5.0 - currentBonus).toFixed(2)}% VS AAVE
      </text>

      {/* Active Keeper 01 winning point */}
      <circle
        cx={cursorX}
        cy={cursorY}
        r={locked > 0.5 ? 7 : 5.5}
        fill="#e41613"
        stroke="#ffffff"
        strokeWidth="2"
      />
      <rect
        x={Math.max(76, cursorX - 96)}
        y={cursorY + 12}
        width="192"
        height="24"
        rx="2"
        fill={locked > 0.5 ? "#2b2b2b" : "#f7f7f7"}
        stroke="#2b2b2b"
        strokeOpacity="0.2"
      />
      <text
        x={Math.max(172, cursorX)}
        y={cursorY + 28}
        textAnchor="middle"
        fontSize="10"
        fontWeight="700"
        fill={locked > 0.5 ? "#ffffff" : "#2b2b2b"}
        className="font-mono"
      >
        {locked > 0.5
          ? "KEEPER 01 WINS AT 1.23%"
          : `CURRENT BID · ${currentBonus.toFixed(2)}%`}
      </text>

      <HealthFactorGauge hf={1.1026} uid={uid} highlightTone="crimson" />
    </g>
  );
}

function SceneAtomicRescue({ localP, uid }: { localP: number; uid: string }) {
  const settleP = smoothstep(0.04, 0.64, localP);
  const hf = lerp(1.1026, 1.4474, settleP);
  const flowDashOffset = -localP * 48;

  return (
    <g>
      <text
        x="28"
        y="48"
        fontSize="11"
        fontWeight="700"
        letterSpacing="0.08em"
        fill="#166534"
        className="font-mono"
      >
        1 ATOMIC TX · ZERO CUSTODY · FUJI 0x0e79…7af2
      </text>

      {/* Node 1: Winning Keeper */}
      <rect
        x="28"
        y="86"
        width="126"
        height="224"
        rx="2"
        fill="#f7f7f7"
        stroke="#2b2b2b"
        strokeOpacity="0.22"
      />
      <text
        x="91"
        y="118"
        textAnchor="middle"
        fontSize="10"
        fontWeight="700"
        fill="#6e6e6e"
        className="font-mono"
      >
        KEEPER 01
      </text>
      <text
        x="91"
        y="142"
        textAnchor="middle"
        fontSize="14"
        fontWeight="600"
        fill="#2b2b2b"
        className="font-sans"
      >
        Liquidity Bot
      </text>
      <rect
        x="40"
        y="168"
        width="102"
        height="48"
        rx="2"
        fill="#ffffff"
        stroke="#2b2b2b"
        strokeOpacity="0.15"
      />
      <text
        x="91"
        y="189"
        textAnchor="middle"
        fontSize="10"
        fill="#6e6e6e"
        className="font-mono"
      >
        SENDS
      </text>
      <text
        x="91"
        y="206"
        textAnchor="middle"
        fontSize="10.5"
        fontWeight="700"
        fill="#2b2b2b"
        className="font-mono"
      >
        0.737621 USDC
      </text>
      <rect
        x="40"
        y="230"
        width="102"
        height="48"
        rx="2"
        fill="#ecfdf5"
        stroke="#166534"
        strokeOpacity="0.35"
      />
      <text
        x="91"
        y="251"
        textAnchor="middle"
        fontSize="10"
        fill="#166534"
        className="font-mono"
      >
        EARNS
      </text>
      <text
        x="91"
        y="268"
        textAnchor="middle"
        fontSize="10.5"
        fontWeight="700"
        fill="#166534"
        className="font-mono"
      >
        aWAVAX + 1.23%
      </text>

      {/* Node 2: RescueBid.sol Router */}
      <rect
        x="218"
        y="86"
        width="146"
        height="224"
        rx="2"
        fill="#ffffff"
        stroke="#2b2b2b"
        strokeWidth="1.5"
      />
      <rect x="218" y="86" width="146" height="4" fill="#166534" />
      <text
        x="291"
        y="118"
        textAnchor="middle"
        fontSize="10"
        fontWeight="700"
        fill="#166534"
        className="font-mono"
      >
        ATOMIC ROUTER
      </text>
      <text
        x="291"
        y="142"
        textAnchor="middle"
        fontSize="15"
        fontWeight="600"
        fill="#2b2b2b"
        className="font-sans"
      >
        RescueBid.sol
      </text>
      <text
        x="291"
        y="174"
        textAnchor="middle"
        fontSize="10.5"
        fill="#2b2b2b"
        className="font-mono"
      >
        ✓ Checks HF &lt; 1.20
      </text>
      <text
        x="291"
        y="198"
        textAnchor="middle"
        fontSize="10.5"
        fill="#2b2b2b"
        className="font-mono"
      >
        ✓ Caps repay to 1.45
      </text>
      <text
        x="291"
        y="222"
        textAnchor="middle"
        fontSize="10.5"
        fill="#2b2b2b"
        className="font-mono"
      >
        ✓ Enforces +1% guard
      </text>
      <rect
        x="232"
        y="250"
        width="118"
        height="40"
        rx="2"
        fill="#f7f7f7"
        stroke="#2b2b2b"
        strokeOpacity="0.15"
      />
      <text
        x="291"
        y="268"
        textAnchor="middle"
        fontSize="9.5"
        fontWeight="700"
        fill="#6e6e6e"
        className="font-mono"
      >
        POST-RESCUE HF
      </text>
      <text
        x="291"
        y="283"
        textAnchor="middle"
        fontSize="12"
        fontWeight="700"
        fill="#166534"
        className="font-mono"
      >
        {hf.toFixed(4)}
      </text>

      {/* Node 3: Aave V3 Pool */}
      <rect
        x="428"
        y="86"
        width="116"
        height="224"
        rx="2"
        fill="#f7f7f7"
        stroke="#2b2b2b"
        strokeOpacity="0.22"
      />
      <text
        x="486"
        y="118"
        textAnchor="middle"
        fontSize="10"
        fontWeight="700"
        fill="#6e6e6e"
        className="font-mono"
      >
        AAVE V3 POOL
      </text>
      <text
        x="486"
        y="142"
        textAnchor="middle"
        fontSize="14"
        fontWeight="600"
        fill="#2b2b2b"
        className="font-sans"
      >
        Avalanche
      </text>
      <text
        x="486"
        y="188"
        textAnchor="middle"
        fontSize="10"
        fill="#6e6e6e"
        className="font-mono"
      >
        DEBT REDUCED
      </text>
      <text
        x="486"
        y="206"
        textAnchor="middle"
        fontSize="11.5"
        fontWeight="700"
        fill="#2b2b2b"
        className="font-mono"
      >
        −0.7376 USDC
      </text>
      <text
        x="486"
        y="252"
        textAnchor="middle"
        fontSize="10"
        fill="#166534"
        className="font-mono"
      >
        SAVED VS LIQ
      </text>
      <text
        x="486"
        y="270"
        textAnchor="middle"
        fontSize="13"
        fontWeight="700"
        fill="#166534"
        className="font-mono"
      >
        3.77%
      </text>

      {/* Top settlement flow: Keeper -> RescueBid -> Aave (1. Repay USDC) */}
      <line
        x1="154"
        y1="152"
        x2="218"
        y2="152"
        stroke="#2b2b2b"
        strokeWidth="2"
        strokeDasharray="6 4"
        strokeDashoffset={flowDashOffset}
      />
      <line
        x1="364"
        y1="152"
        x2="428"
        y2="152"
        stroke="#2b2b2b"
        strokeWidth="2"
        strokeDasharray="6 4"
        strokeDashoffset={flowDashOffset}
      />
      <polygon points="424,147 432,152 424,157" fill="#2b2b2b" />
      <text
        x="291"
        y="74"
        textAnchor="middle"
        fontSize="10"
        fontWeight="700"
        fill="#2b2b2b"
        className="font-mono"
      >
        1. REPAY DEBT (0.737621 USDC) →
      </text>

      {/* Bottom settlement flow: Aave -> RescueBid -> Keeper (2. Collateral + 1.23%) */}
      <line
        x1="428"
        y1="254"
        x2="364"
        y2="254"
        stroke="#166534"
        strokeWidth="2"
        strokeDasharray="6 4"
        strokeDashoffset={-flowDashOffset}
      />
      <line
        x1="218"
        y1="254"
        x2="154"
        y2="254"
        stroke="#166534"
        strokeWidth="2"
        strokeDasharray="6 4"
        strokeDashoffset={-flowDashOffset}
      />
      <polygon points="158,249 150,254 158,259" fill="#166534" />
      <text
        x="291"
        y="334"
        textAnchor="middle"
        fontSize="10"
        fontWeight="700"
        fill="#166534"
        className="font-mono"
      >
        ← 2. BOUNDED aWAVAX + 1.23% REWARD
      </text>

      <HealthFactorGauge hf={hf} uid={uid} highlightTone="emerald" />
    </g>
  );
}

function StageVisual({
  chapterIndex,
  localP,
  uid,
}: {
  chapterIndex: number;
  localP: number;
  uid: string;
}) {
  if (chapterIndex === 0) {
    return <SceneRuleCap localP={localP} uid={uid} />;
  }
  if (chapterIndex === 1) {
    return <ScenePriceDrop localP={localP} uid={uid} />;
  }
  if (chapterIndex === 2) {
    return <SceneKeeperAuction localP={localP} uid={uid} />;
  }
  return <SceneAtomicRescue localP={localP} uid={uid} />;
}

function SvgDefs({ uid }: { uid: string }) {
  return (
    <defs>
      <pattern
        id={`${uid}-hatch`}
        width="8"
        height="8"
        patternTransform="rotate(45 0 0)"
        patternUnits="userSpaceOnUse"
      >
        <line
          x1="0"
          y1="0"
          x2="0"
          y2="8"
          stroke="#e41613"
          strokeOpacity="0.3"
          strokeWidth="2"
        />
      </pattern>
      <pattern
        id={`${uid}-saved`}
        width="10"
        height="10"
        patternTransform="rotate(-45 0 0)"
        patternUnits="userSpaceOnUse"
      >
        <line
          x1="0"
          y1="0"
          x2="0"
          y2="10"
          stroke="#166534"
          strokeOpacity="0.16"
          strokeWidth="2"
        />
      </pattern>
    </defs>
  );
}

export function PinnedShowcase() {
  const uid = useId().replace(/:/g, "");
  const sectionRef = useRef<HTMLElement>(null);
  const targetPRef = useRef(0);
  const currentPRef = useRef(0);
  const [p, setP] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    let rafId = 0;

    const measureTarget = () => {
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const travel = Math.max(1, rect.height - window.innerHeight);
      targetPRef.current = clamp01(-rect.top / travel);
    };

    const tick = () => {
      const diff = targetPRef.current - currentPRef.current;
      if (Math.abs(diff) > 0.0004) {
        currentPRef.current += diff * 0.14;
        setP(currentPRef.current);
        rafId = window.requestAnimationFrame(tick);
      } else {
        currentPRef.current = targetPRef.current;
        setP(currentPRef.current);
        rafId = 0;
      }
    };

    const onScroll = () => {
      measureTarget();
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    measureTarget();
    currentPRef.current = targetPRef.current;
    onScroll();

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const jumpToChapter = (jumpP: number) => {
    const el = sectionRef.current;
    if (!el) return;
    const top = window.scrollY + el.getBoundingClientRect().top;
    const travel = Math.max(1, el.offsetHeight - window.innerHeight);
    const dest = top + travel * clamp01(jumpP);
    window.dispatchEvent(
      new CustomEvent("belay:scrollto", { detail: { target: dest, offset: 0 } }),
    );
  };

  const motions = CHAPTERS.map((_, idx) => getChapterMotion(p, idx));
  let activeIdx = 0;
  for (let i = 1; i < motions.length; i++) {
    if (motions[i].weight > motions[activeIdx].weight) activeIdx = i;
  }

  const telemetry = computeTelemetry(p);

  return (
    <section
      id="walkthrough"
      ref={sectionRef}
      className="relative z-10 bg-[#ebebeb] text-[#2b2b2b] lg:h-[440vh] motion-reduce:h-auto"
    >
      {/* Desktop Sticky Interactive Mechanism Stage */}
      <div className="sticky top-0 hidden h-[100dvh] w-full flex-col justify-between overflow-hidden px-8 pt-[86px] pb-7 xl:px-12 lg:flex motion-reduce:hidden">
        <div className="mx-auto flex h-full w-full max-w-[1320px] flex-col justify-between gap-5">
          {/* Top 4-stage clickable progress rail */}
          <div className="relative shrink-0 border-b border-[#2b2b2b]/15 pb-3">
            <nav
              aria-label="Walkthrough stages"
              className="grid grid-cols-4 gap-4"
            >
              {CHAPTERS.map((item, idx) => {
                const isActive = idx === activeIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => jumpToChapter(item.jumpP)}
                    className={`flex cursor-pointer items-center gap-2.5 text-left transition-opacity duration-300 ${
                      isActive
                        ? "text-[#2b2b2b] opacity-100"
                        : "text-[#6e6e6e] opacity-60 hover:opacity-100"
                    }`}
                  >
                    <span
                      className={`font-mono text-[11px] font-bold ${
                        isActive ? "text-[#e41613]" : "text-[#6e6e6e]"
                      }`}
                    >
                      {item.step}
                    </span>
                    <span className="text-[13px] font-medium tracking-[-0.01em]">
                      {item.tabLabel}
                    </span>
                  </button>
                );
              })}
            </nav>
            <div className="absolute inset-x-0 bottom-[-1px] h-[2px] bg-transparent">
              <div
                className="h-full bg-[#e41613] transition-[width] duration-75"
                style={{ width: `${(p * 100).toFixed(2)}%` }}
              />
            </div>
          </div>

          {/* 12-column split body: sequential story (left) + live visual plate (right) */}
          <div className="grid min-h-0 flex-1 grid-cols-12 items-center gap-8 xl:gap-10">
            {/* Left 5 columns: Non-overlapping narrative + 2x2 specs + CTA */}
            <div className="relative col-span-5 h-full max-h-[500px]">
              {CHAPTERS.map((ch, idx) => {
                const { textWeight } = motions[idx];
                const isDom = idx === activeIdx;
                const isVisible = textWeight > 0.01;
                return (
                  <div
                    key={ch.id}
                    aria-hidden={!isDom}
                    style={{
                      opacity: textWeight,
                      transform: `translate3d(0, ${(1 - textWeight) * 14}px, 0)`,
                      visibility: isVisible ? "visible" : "hidden",
                      pointerEvents: isDom ? "auto" : "none",
                    }}
                    className="absolute inset-0 flex flex-col justify-between py-2"
                  >
                    <div className="space-y-4">
                      <p className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#e41613]">
                        {ch.kicker}
                      </p>
                      <h3 className="text-[clamp(2rem,3.3vw,3.1rem)] font-medium leading-[1.0] tracking-[-0.04em] text-[#2b2b2b]">
                        {ch.title}
                      </h3>
                      <p className="max-w-md text-[15px] leading-[1.55] text-[#4a4a4a]">
                        {ch.description}
                      </p>
                    </div>

                    <div className="space-y-6">
                      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-[#2b2b2b]/15 pt-5">
                        {ch.specs.map((spec) => (
                          <div key={spec.key}>
                            <dt className="font-mono text-[10px] font-bold uppercase tracking-[0.07em] text-[#6e6e6e]">
                              {spec.key}
                            </dt>
                            <dd className="mt-1 text-[14px] font-medium tabular-nums tracking-[-0.01em] text-[#2b2b2b]">
                              {spec.value}
                            </dd>
                          </div>
                        ))}
                      </dl>

                      <div>
                        {ch.external ? (
                          <a
                            href={ch.linkHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="belay-link text-[13px]"
                          >
                            {ch.linkLabel}
                          </a>
                        ) : ch.linkHref.startsWith("#") ? (
                          <a href={ch.linkHref} className="belay-link text-[13px]">
                            {ch.linkLabel}
                          </a>
                        ) : (
                          <Link
                            href={ch.linkHref}
                            className="belay-link text-[13px]"
                          >
                            {ch.linkLabel}
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Right 7 columns: Live Protocol Mechanism Plate */}
            <div className="col-span-7 flex h-full max-h-[540px] flex-col border border-[#2b2b2b]/15 bg-white shadow-[0_14px_40px_rgba(0,0,0,0.04)]">
              {/* Telemetry header */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#2b2b2b]/12 px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#6e6e6e]">
                    AAVE V3 · aWAVAX / USDC
                  </span>
                  <span
                    className={`border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em] ${
                      telemetry.statusTone === "emerald"
                        ? "border-[#166534]/35 bg-[#ecfdf5] text-[#166534]"
                        : telemetry.statusTone === "crimson"
                          ? "border-[#e41613]/35 bg-[#e41613]/10 text-[#e41613]"
                          : "border-[#2b2b2b]/20 bg-[#f7f7f7] text-[#2b2b2b]"
                    }`}
                  >
                    {telemetry.statusLabel}
                  </span>
                </div>

                <div className="flex items-center gap-6">
                  <div className="text-right">
                    <p className="font-mono text-[9px] uppercase tracking-[0.07em] text-[#6e6e6e]">
                      AVAX / USD
                    </p>
                    <p className="font-mono text-[13px] font-bold tabular-nums text-[#2b2b2b]">
                      ${telemetry.avaxPrice.toFixed(2)}
                    </p>
                  </div>
                  <div className="h-6 w-px bg-[#2b2b2b]/12" />
                  <div className="text-right">
                    <p className="font-mono text-[9px] uppercase tracking-[0.07em] text-[#6e6e6e]">
                      HEALTH FACTOR
                    </p>
                    <p
                      className={`font-serif text-[26px] leading-none tabular-nums ${
                        telemetry.statusTone === "emerald"
                          ? "text-[#166534]"
                          : telemetry.statusTone === "crimson"
                            ? "text-[#e41613]"
                            : "text-[#2b2b2b]"
                      }`}
                    >
                      {telemetry.hf.toFixed(telemetry.hf < 1.3 || p >= 0.75 ? 4 : 2)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Center animated SVG stage */}
              <div className="relative min-h-0 flex-1 bg-white">
                {CHAPTERS.map((ch, idx) => {
                  const { weight, localP } = motions[idx];
                  const isVisible = weight > 0.01;
                  return (
                    <div
                      key={ch.id}
                      style={{
                        opacity: weight,
                        visibility: isVisible ? "visible" : "hidden",
                      }}
                      className="absolute inset-0 flex items-center justify-center p-3"
                    >
                      <svg
                        viewBox="0 0 720 390"
                        role="img"
                        aria-label={ch.title}
                        className="h-full w-full"
                      >
                        <SvgDefs uid={`${uid}-d-${idx}`} />
                        <StageVisual
                          chapterIndex={idx}
                          localP={localP}
                          uid={`${uid}-d-${idx}`}
                        />
                      </svg>
                    </div>
                  );
                })}
              </div>

              {/* Footer journey ribbon */}
              <div className="border-t border-[#2b2b2b]/12 bg-[#f7f7f7] px-5 py-3">
                <div className="relative mb-2 h-1.5 w-full bg-[#e5e5e5]">
                  <div
                    className="h-full bg-[#e41613]"
                    style={{ width: `${(p * 100).toFixed(2)}%` }}
                  />
                  <div
                    className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 border border-white bg-[#2b2b2b]"
                    style={{ left: `${(p * 100).toFixed(2)}%` }}
                  />
                </div>
                <div className="grid grid-cols-4 font-mono text-[10px] text-[#6e6e6e]">
                  <span>1.45 Armed</span>
                  <span className="text-center">1.20 Trigger</span>
                  <span className="text-center">1.1026 Bid (1.23%)</span>
                  <span className="text-right font-semibold text-[#166534]">
                    1.4474 Rescued
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile, Tablet & Reduced-Motion vertical stack of all 4 visual stages */}
      <div className="block space-y-6 px-4 py-14 sm:px-8 lg:hidden motion-reduce:block">
        <div className="mx-auto max-w-3xl space-y-6">
          {CHAPTERS.map((ch, idx) => (
            <article
              key={ch.id}
              className="border border-[#2b2b2b]/15 bg-white p-5 sm:p-7"
            >
              <div className="space-y-2.5">
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#e41613]">
                  {ch.kicker}
                </p>
                <h3 className="text-2xl font-medium tracking-[-0.03em] text-[#2b2b2b] sm:text-3xl">
                  {ch.title}
                </h3>
                <p className="text-[14px] leading-relaxed text-[#4a4a4a] sm:text-[15px]">
                  {ch.description}
                </p>
              </div>

              <div className="mt-5 border border-[#2b2b2b]/12 bg-[#fafafa] p-2">
                <svg
                  viewBox="0 0 720 390"
                  role="img"
                  aria-label={ch.title}
                  className="h-auto w-full"
                >
                  <SvgDefs uid={`${uid}-m-${idx}`} />
                  <StageVisual
                    chapterIndex={idx}
                    localP={0.9}
                    uid={`${uid}-m-${idx}`}
                  />
                </svg>
              </div>

              <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[#2b2b2b]/12 pt-4">
                {ch.specs.map((spec) => (
                  <div key={spec.key}>
                    <dt className="font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-[#6e6e6e]">
                      {spec.key}
                    </dt>
                    <dd className="mt-0.5 text-[13px] font-medium tabular-nums text-[#2b2b2b]">
                      {spec.value}
                    </dd>
                  </div>
                ))}
              </dl>

              <div className="mt-5">
                {ch.external ? (
                  <a
                    href={ch.linkHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="belay-link text-[13px]"
                  >
                    {ch.linkLabel}
                  </a>
                ) : ch.linkHref.startsWith("#") ? (
                  <a href={ch.linkHref} className="belay-link text-[13px]">
                    {ch.linkLabel}
                  </a>
                ) : (
                  <Link href={ch.linkHref} className="belay-link text-[13px]">
                    {ch.linkLabel}
                  </Link>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
