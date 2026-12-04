"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";

const SNOWTRACE_TX_URL =
  "https://testnet.snowtrace.io/tx/0x0e79bb39ec4e29cd00bff2f90cf0358ee161538e381dcdbd452518b7ae757af2";

interface ChapterSpec {
  key: string;
  value: string;
}

interface Chapter {
  id: string;
  label: string;
  line1: string;
  line2: string;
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
    label: "Rule & Cap",
    line1: "Rule",
    line2: "& Cap",
    description:
      "Borrower approves a limited aWAVAX cap and sets trigger 1.20, target 1.45, and bonus 0.5–2%. The position stays in their wallet.",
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
    jumpP: 0.09,
  },
  {
    id: "drop",
    label: "Price Drop",
    line1: "Price",
    line2: "Drop",
    description:
      "AVAX falls and the health factor crosses 1.20. Without Belay, a drop under 1.00 triggers Aave's 5% liquidation penalty.",
    linkLabel: "Simulate price drop",
    linkHref: "#simulator",
    external: false,
    specs: [
      { key: "Oracle", value: "Chainlink AVAX/USD" },
      { key: "Danger zone", value: "HF < 1.20" },
      { key: "Aave liquidation", value: "HF < 1.00" },
      { key: "Liquidation penalty", value: "5.00%" },
    ],
    range: [0.25, 0.5],
    jumpP: 0.37,
  },
  {
    id: "auction",
    label: "Keeper Auction",
    line1: "Keeper",
    line2: "Auction",
    description:
      "The reward climbs linearly from 0.5% at the trigger to 2.0% at HF 1.00. Keepers compete to act early and repay just enough debt to hit the target.",
    linkLabel: "Open keeper desk",
    linkHref: "/app",
    external: false,
    specs: [
      { key: "Curve", value: "Reverse Dutch" },
      { key: "Bonus range", value: "0.50% → 2.00%" },
      { key: "Custody", value: "Zero (atomic tx)" },
      { key: "Overshoot guard", value: "Target + 1%" },
    ],
    range: [0.5, 0.75],
    jumpP: 0.62,
  },
  {
    id: "proof",
    label: "Fuji Proof",
    line1: "Fuji",
    line2: "Proof",
    description:
      "Executed on Avalanche Fuji against live Aave V3 and Circle USDC. The position recovered to 1.4474 with 3.77% saved versus liquidation.",
    linkLabel: "View on Snowtrace ↗",
    linkHref: SNOWTRACE_TX_URL,
    external: true,
    specs: [
      { key: "Repaid", value: "0.737621 USDC" },
      { key: "Keeper bonus", value: "1.23%" },
      { key: "Health factor", value: "1.1026 → 1.4474" },
      { key: "Tx hash", value: "0x0e79…7af2" },
    ],
    range: [0.75, 1.0],
    jumpP: 0.91,
  },
];

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / Math.max(1e-5, e1 - e0));
  return t * t * (3 - 2 * t);
}

function getChapterMotion(
  p: number,
  index: number,
): { weight: number; textWeight: number; drift: number } {
  const [start, end] = CHAPTERS[index].range;
  const center = (start + end) * 0.5;
  const halfSpan = (end - start) * 0.5 + 0.04;
  const drift = Math.max(-1, Math.min(1, (p - center) / halfSpan));

  // Title crossfade (brief graceful overlap)
  let enter = 1;
  if (index > 0) {
    enter = smoothstep(start - 0.025, start + 0.035, p);
  }
  let exit = 1;
  if (index < CHAPTERS.length - 1) {
    exit = 1 - smoothstep(end - 0.035, end + 0.025, p);
  }

  // Body & spec sequential fade (zero simultaneous overlap between adjacent chapters)
  let textEnter = 1;
  if (index > 0) {
    textEnter = smoothstep(start + 0.005, start + 0.055, p);
  }
  let textExit = 1;
  if (index < CHAPTERS.length - 1) {
    textExit = 1 - smoothstep(end - 0.055, end - 0.005, p);
  }

  return {
    weight: clamp01(Math.min(enter, exit)),
    textWeight: clamp01(Math.min(textEnter, textExit)),
    drift,
  };
}

function ContinuousTelemetry({ p }: { p: number }) {
  // Smooth continuous interpolation across 0 -> 1 without discrete snaps
  const dropPhase = smoothstep(0.18, 0.42, p);
  const rescuePhase = smoothstep(0.62, 0.88, p);
  const hf = 1.45 - 0.35 * dropPhase + 0.3474 * rescuePhase;
  const needleRatio = clamp01((hf - 0.9) / (1.6 - 0.9));
  const needleX = 24 + needleRatio * 352;

  const auctionRamp = smoothstep(0.32, 0.72, p) * (1 - 0.15 * rescuePhase);
  const collHeight = lerp(42, 34, dropPhase * (1 - 0.3 * rescuePhase));
  const debtHeight = lerp(34, 18, rescuePhase);
  const proofOpacity = smoothstep(0.7, 0.82, p);

  return (
    <svg
      viewBox="0 0 420 116"
      aria-hidden="true"
      className="h-auto w-full max-w-[380px] select-none mix-blend-multiply sm:max-w-[430px]"
    >
      {/* Health Factor Elevation Line */}
      <text
        x="24"
        y="16"
        fill="#555555"
        fontSize="9.5"
        fontWeight="600"
        fontFamily="var(--font-mono), monospace"
        letterSpacing="0.08em"
      >
        LIVE HF TRACE
      </text>
      <text
        x="376"
        y="16"
        textAnchor="end"
        fill="#2b2b2b"
        fontSize="11"
        fontWeight="600"
        fontFamily="var(--font-mono), monospace"
      >
        {hf.toFixed(4)}
      </text>

      <line
        x1="24"
        y1="30"
        x2="376"
        y2="30"
        stroke="#2b2b2b"
        strokeOpacity="0.22"
        strokeWidth="1.5"
      />
      <line x1="24" y1="30" x2="74" y2="30" stroke="#e41613" strokeWidth="2.5" />
      {/* 1.20 Trigger Tick */}
      <line x1="175" y1="24" x2="175" y2="36" stroke="#2b2b2b" strokeWidth="1" />
      <circle
        cx={needleX}
        cy="30"
        r="4.5"
        fill={hf < 1.2 ? "#e41613" : "#2b2b2b"}
      />

      {/* Left: Reverse-Dutch Bonus Slope */}
      <text
        x="24"
        y="56"
        fill="#555555"
        fontSize="8.5"
        fontWeight="600"
        fontFamily="var(--font-mono), monospace"
        letterSpacing="0.06em"
      >
        AUCTION CURVE
      </text>
      <polyline
        fill="none"
        stroke="#2b2b2b"
        strokeOpacity="0.35"
        strokeWidth="1.2"
        points="24,102 82,92 138,68"
      />
      <line
        x1="24"
        y1="102"
        x2={24 + 114 * auctionRamp}
        y2={102 - 34 * auctionRamp}
        stroke="#e41613"
        strokeWidth="2"
      />
      <circle
        cx={24 + 114 * auctionRamp}
        cy={102 - 34 * auctionRamp}
        r="3"
        fill="#e41613"
      />

      {/* Mid: Collateral / Debt Ratio Bars */}
      <text
        x="182"
        y="56"
        fill="#555555"
        fontSize="8.5"
        fontWeight="600"
        fontFamily="var(--font-mono), monospace"
        letterSpacing="0.06em"
      >
        COLLATERAL / DEBT
      </text>
      <rect
        x="182"
        y={102 - collHeight}
        width="26"
        height={collHeight}
        fill="#2b2b2b"
      />
      <rect
        x="216"
        y={102 - debtHeight}
        width="26"
        height={debtHeight}
        fill={hf < 1.2 ? "#e41613" : "#6e6e6e"}
      />

      {/* Right: Fuji Proof Watermark fading in cleanly on Ch 4 */}
      <g opacity={proofOpacity}>
        <text
          x="278"
          y="74"
          fill="#2b2b2b"
          fontSize="10"
          fontWeight="600"
          fontFamily="var(--font-mono), monospace"
        >
          0.7376 USDC
        </text>
        <text
          x="278"
          y="90"
          fill="#e41613"
          fontSize="10"
          fontWeight="600"
          fontFamily="var(--font-mono), monospace"
        >
          +1.23% · SAVED 3.77%
        </text>
      </g>
    </svg>
  );
}

export function PinnedShowcase() {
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
        currentPRef.current += diff * 0.12;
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

  // Determine dominant chapter for nav highlight & counter
  const motions = CHAPTERS.map((_, idx) => getChapterMotion(p, idx));
  let activeIdx = 0;
  for (let i = 1; i < motions.length; i++) {
    if (motions[i].weight > motions[activeIdx].weight) activeIdx = i;
  }

  // Smooth continuous translation for the monumental right-edge crimson peak monoliths
  const monoY = lerp(36, -54, p);
  const apexRise = lerp(0, -32, Math.sin(p * Math.PI));

  return (
    <section
      id="walkthrough"
      ref={sectionRef}
      className="relative z-10 h-[460vh] bg-[#d5d5d5] text-[#2b2b2b] motion-reduce:h-auto"
    >
      {/* Interactive pinned stone-grey stage */}
      <div className="sticky top-0 flex h-[100dvh] w-full flex-col justify-between overflow-hidden px-5 pt-[88px] pb-5 sm:px-12 sm:pt-[96px] sm:pb-10 motion-reduce:hidden">
        {/* Desktop monumental full-bleed right-edge crimson architectural monoliths */}
        <svg
          viewBox="0 0 700 900"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-0 z-0 hidden h-full w-[46vw] select-none sm:block"
        >
          {/* Upper architectural crimson peak-gable monolith */}
          <polygon
            points={`0,${290 + monoY} 340,${115 + monoY + apexRise} 700,${290 + monoY} 700,${455 + monoY} 0,${455 + monoY}`}
            fill="#e41613"
          />
          {/* Lower architectural crimson peak-gable monolith anchored through bottom-right specs */}
          <polygon
            points={`0,${525 + monoY * 0.55} 340,${350 + monoY * 0.55 + apexRise} 700,${525 + monoY * 0.55} 700,900 0,900`}
            fill="#e41613"
          />
        </svg>

        {/* Mobile crimson architectural peak-gable band behind bottom specs (zero overlap with telemetry or description) */}
        <svg
          viewBox="0 0 400 220"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-[176px] w-full select-none sm:hidden"
        >
          <polygon points="0,42 200,0 400,42 400,220 0,220" fill="#e41613" />
        </svg>

        {/* Top bar: chapter nav + non-wrapping counter */}
        <div className="relative z-20 flex items-start justify-between gap-4">
          <nav
            aria-label="Walkthrough stages"
            className="flex flex-wrap items-center gap-x-4 gap-y-1.5 sm:flex-col sm:items-start"
          >
            {CHAPTERS.map((item, idx) => {
              const isActive = idx === activeIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => jumpToChapter(item.jumpP)}
                  className={`cursor-pointer whitespace-nowrap text-left text-[12.5px] font-medium tracking-[-0.01em] transition-opacity duration-300 sm:text-[13px] ${
                    isActive
                      ? "text-[#2b2b2b] opacity-100"
                      : "text-[#2b2b2b] opacity-40 hover:opacity-75"
                  }`}
                >
                  <span className="mr-1.5 font-mono text-[11px]">
                    0{idx + 1}
                  </span>
                  {item.label}
                </button>
              );
            })}
          </nav>

          <p className="shrink-0 whitespace-nowrap font-mono text-xs tracking-wider text-[#2b2b2b]/80">
            0{activeIdx + 1} / 0{CHAPTERS.length}
          </p>
        </div>

        {/* Center stage: Frameless telemetry strip above + giant crossfading mix-blend-multiply display titles */}
        <div className="relative z-10 my-auto flex w-full flex-col justify-center gap-4 sm:gap-8">
          <div className="w-full">
            <ContinuousTelemetry p={p} />
          </div>

          <div className="relative h-[132px] w-full sm:h-[260px]">
            {CHAPTERS.map((ch, idx) => {
              const { weight, drift } = motions[idx];
              const isVisible = weight > 0.01;
              return (
                <div
                  key={ch.id}
                  aria-hidden={idx !== activeIdx}
                  style={{
                    opacity: weight,
                    transform: `translate3d(0, ${drift * -42}px, 0)`,
                    visibility: isVisible ? "visible" : "hidden",
                  }}
                  className="pointer-events-none absolute inset-0 flex items-center mix-blend-multiply"
                >
                  <p className="w-full max-w-[1160px] select-none text-[clamp(3.1rem,10vw,9.4rem)] font-medium leading-[0.80] tracking-[-0.045em] text-[#2b2b2b]">
                    <span className="block">{ch.line1}</span>
                    <span className="block pl-[18vw] sm:pl-[26vw]">
                      {ch.line2}
                    </span>
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom bar: crossfading description/link (left) and vertical specs (right over crimson monolith) */}
        <div className="relative z-20 grid grid-cols-1 items-end gap-5 sm:grid-cols-12 sm:gap-6">
          <div className="relative min-h-[104px] sm:col-span-6 sm:min-h-[84px]">
            {CHAPTERS.map((ch, idx) => {
              const { textWeight, drift } = motions[idx];
              const isDom = idx === activeIdx;
              const isVisible = textWeight > 0.01;
              return (
                <div
                  key={ch.id}
                  aria-hidden={!isDom}
                  style={{
                    opacity: textWeight,
                    transform: `translate3d(0, ${drift * -14}px, 0)`,
                    visibility: isVisible ? "visible" : "hidden",
                    pointerEvents: isDom ? "auto" : "none",
                  }}
                  className="absolute inset-x-0 bottom-4 max-w-xs space-y-2.5 sm:bottom-0"
                >
                  <p className="text-[13px] font-medium leading-[1.35] tracking-[-0.01em] text-[#2b2b2b] sm:text-[14px]">
                    {ch.description}
                  </p>
                  {ch.external ? (
                    <a
                      href={ch.linkHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="belay-link text-[12px]"
                    >
                      {ch.linkLabel}
                    </a>
                  ) : ch.linkHref.startsWith("#") ? (
                    <a href={ch.linkHref} className="belay-link text-[12px]">
                      {ch.linkLabel}
                    </a>
                  ) : (
                    <Link href={ch.linkHref} className="belay-link text-[12px]">
                      {ch.linkLabel}
                    </Link>
                  )}
                </div>
              );
            })}
          </div>

          <div className="relative min-h-[104px] sm:col-span-6 sm:min-h-[156px]">
            {CHAPTERS.map((ch, idx) => {
              const { textWeight, drift } = motions[idx];
              const isDom = idx === activeIdx;
              const isVisible = textWeight > 0.01;
              return (
                <dl
                  key={ch.id}
                  aria-hidden={!isDom}
                  style={{
                    opacity: textWeight,
                    transform: `translate3d(0, ${drift * -16}px, 0)`,
                    visibility: isVisible ? "visible" : "hidden",
                  }}
                  className="absolute inset-x-0 bottom-0 grid grid-cols-2 gap-x-4 gap-y-2 sm:flex sm:flex-col sm:items-end sm:gap-y-2 sm:text-right"
                >
                  {ch.specs.map((spec) => (
                    <div key={spec.key}>
                      <dt className="text-[10px] font-bold uppercase tracking-[0.06em] text-white/80">
                        {spec.key}
                      </dt>
                      <dd className="font-mono text-[12px] font-medium text-white sm:text-[13px]">
                        {spec.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              );
            })}
          </div>
        </div>
      </div>

      {/* Reduced-motion fallback: stacked architectural bands */}
      <div className="hidden space-y-6 px-5 py-16 sm:px-10 motion-reduce:block">
        {CHAPTERS.map((item, idx) => (
          <div
            key={item.id}
            className="mx-auto grid max-w-[1320px] grid-cols-1 gap-8 border border-[#2b2b2b]/20 bg-[#e2e2e2] p-6 sm:p-10 md:grid-cols-12"
          >
            <div className="space-y-4 md:col-span-7">
              <p className="font-mono text-xs uppercase tracking-wider text-[#555555]">
                0{idx + 1} · {item.label}
              </p>
              <h3 className="text-4xl font-medium tracking-[-0.04em] text-[#2b2b2b]">
                {item.line1} {item.line2}
              </h3>
              <p className="max-w-md text-[15px] leading-relaxed text-[#2b2b2b]">
                {item.description}
              </p>
            </div>
            <dl className="grid grid-cols-2 gap-4 md:col-span-5">
              {item.specs.map((spec) => (
                <div key={spec.key}>
                  <dt className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#555555]">
                    {spec.key}
                  </dt>
                  <dd className="font-mono text-sm font-medium text-[#2b2b2b]">
                    {spec.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </section>
  );
}
