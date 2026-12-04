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
    jumpP: 0.08,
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
    jumpP: 0.34,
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
    jumpP: 0.92,
  },
];

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

function chapterIndexFromP(p: number): number {
  if (p < 0.25) return 0;
  if (p < 0.5) return 1;
  if (p < 0.75) return 2;
  return 3;
}

function TelemetryCard({ activeIdx }: { activeIdx: number }) {
  const needleRatio =
    activeIdx === 0 ? 0.74 : activeIdx === 1 ? 0.34 : activeIdx === 2 ? 0.5 : 0.78;
  const needleX = 28 + needleRatio * 344;
  const curveFill =
    activeIdx === 0 ? 0.15 : activeIdx === 1 ? 0.45 : activeIdx === 2 ? 0.78 : 1;

  return (
    <svg
      viewBox="0 0 400 264"
      aria-hidden="true"
      className="h-auto max-h-[34dvh] w-full max-w-[440px] select-none sm:max-h-[40dvh]"
    >
      <rect
        x="1"
        y="1"
        width="398"
        height="262"
        fill="#f2f2f2"
        stroke="#2b2b2b"
        strokeWidth="1.2"
      />

      <line x1="1" y1="68" x2="399" y2="68" stroke="#d5d5d5" strokeWidth="1" />
      <line x1="1" y1="210" x2="399" y2="210" stroke="#d5d5d5" strokeWidth="1" />
      <line x1="200" y1="68" x2="200" y2="210" stroke="#d5d5d5" strokeWidth="1" />

      {/* Health Factor Track */}
      <text
        x="24"
        y="27"
        fill="#6e6e6e"
        fontSize="10"
        fontWeight="600"
        fontFamily="var(--font-mono), monospace"
        letterSpacing="0.08em"
      >
        HEALTH FACTOR
      </text>
      <text
        x="376"
        y="27"
        textAnchor="end"
        fill="#2b2b2b"
        fontSize="11"
        fontWeight="600"
        fontFamily="var(--font-mono), monospace"
      >
        {activeIdx === 0
          ? "1.45 SAFE"
          : activeIdx === 1
            ? "1.10 AT RISK"
            : activeIdx === 2
              ? "1.10 → QUOTED"
              : "1.4474 RESCUED"}
      </text>

      <line
        x1="28"
        y1="47"
        x2="372"
        y2="47"
        stroke="#2b2b2b"
        strokeOpacity="0.22"
        strokeWidth="2"
      />
      <line x1="28" y1="47" x2="114" y2="47" stroke="#e41613" strokeWidth="3" />
      <line x1="198" y1="39" x2="198" y2="55" stroke="#2b2b2b" strokeWidth="1.2" />
      <circle
        cx={needleX}
        cy="47"
        r="5.5"
        fill={activeIdx === 1 || activeIdx === 2 ? "#e41613" : "#2b2b2b"}
        style={{ transition: "cx 500ms cubic-bezier(0.16, 1, 0.3, 1)" }}
      />

      {/* Left cell: Bonus Curve */}
      <text
        x="20"
        y="90"
        fill="#6e6e6e"
        fontSize="9.5"
        fontWeight="600"
        fontFamily="var(--font-mono), monospace"
        letterSpacing="0.06em"
      >
        BONUS (0.5% → 2.0%)
      </text>
      <polyline
        fill="none"
        stroke="#2b2b2b"
        strokeWidth="1.5"
        points="22,184 86,168 142,132 176,112"
      />
      <line
        x1="22"
        y1="184"
        x2={22 + 154 * curveFill}
        y2={184 - 72 * curveFill}
        stroke="#e41613"
        strokeWidth="2.5"
        style={{ transition: "all 450ms cubic-bezier(0.16, 1, 0.3, 1)" }}
      />
      <circle
        cx={22 + 154 * curveFill}
        cy={184 - 72 * curveFill}
        r="4"
        fill="#e41613"
      />

      {/* Right cell: Collateral vs Debt blocks */}
      <text
        x="220"
        y="90"
        fill="#6e6e6e"
        fontSize="9.5"
        fontWeight="600"
        fontFamily="var(--font-mono), monospace"
        letterSpacing="0.06em"
      >
        POSITION STATE
      </text>
      <rect
        x="244"
        y={activeIdx === 1 ? "122" : "108"}
        width="40"
        height={activeIdx === 1 ? "62" : "76"}
        fill="#2b2b2b"
        style={{ transition: "all 450ms cubic-bezier(0.16, 1, 0.3, 1)" }}
      />
      <rect
        x="310"
        y={activeIdx === 3 ? "148" : "128"}
        width="40"
        height={activeIdx === 3 ? "36" : "56"}
        fill={activeIdx === 1 || activeIdx === 2 ? "#e41613" : "#6e6e6e"}
        style={{ transition: "all 450ms cubic-bezier(0.16, 1, 0.3, 1)" }}
      />
      <text
        x="264"
        y="198"
        textAnchor="middle"
        fill="#2b2b2b"
        fontSize="9"
        fontFamily="var(--font-mono), monospace"
      >
        aWAVAX
      </text>
      <text
        x="330"
        y="198"
        textAnchor="middle"
        fill="#2b2b2b"
        fontSize="9"
        fontFamily="var(--font-mono), monospace"
      >
        USDC
      </text>

      {/* Bottom ledger strip */}
      <text
        x="20"
        y="240"
        fill="#2b2b2b"
        fontSize="11"
        fontWeight="500"
        fontFamily="var(--font-mono), monospace"
      >
        {activeIdx === 0 && "CAP 0.15 aWAVAX · RULE ACTIVE"}
        {activeIdx === 1 && "HF 1.1026 < 1.20 TRIGGER"}
        {activeIdx === 2 && "QUOTE: REPAY 0.7376 USDC · +1.23%"}
        {activeIdx === 3 && "RESCUED ON FUJI · 1.1026 → 1.4474"}
      </text>
      <text
        x="380"
        y="240"
        textAnchor="end"
        fill="#e41613"
        fontSize="11"
        fontWeight="600"
        fontFamily="var(--font-mono), monospace"
      >
        {activeIdx === 3 ? "3.77% SAVED" : "AAVE V3"}
      </text>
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
      if (Math.abs(diff) > 0.0005) {
        currentPRef.current += diff * 0.16;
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

  const activeIdx = chapterIndexFromP(p);
  const chapter = CHAPTERS[activeIdx];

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

  const peakShiftY = 18 - p * 34;
  const peakShiftX = -16 + p * 32;

  return (
    <section
      id="walkthrough"
      ref={sectionRef}
      className="relative z-10 h-[380vh] bg-[#d5d5d5] text-[#2b2b2b] motion-reduce:h-auto"
    >
      {/* Interactive pinned stone-grey stage */}
      <div className="sticky top-0 flex h-[100dvh] w-full flex-col justify-between overflow-hidden px-5 py-6 sm:px-12 sm:py-10 motion-reduce:hidden">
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

          <p className="shrink-0 whitespace-nowrap font-mono text-xs tracking-wider text-[#2b2b2b]/75">
            0{activeIdx + 1} / 0{CHAPTERS.length}
          </p>
        </div>

        {/* Center split stage: Monumental crimson peak-chevrons + staggered title (left) and TelemetryCard (right) */}
        <div className="relative mx-auto my-auto grid w-full max-w-[1240px] grid-cols-1 items-center gap-6 py-2 lg:grid-cols-12 lg:gap-10">
          <div className="relative flex items-center justify-center py-6 lg:col-span-7 lg:py-10">
            {/* Monumental architectural peak-chevrons anchored behind display title */}
            <svg
              viewBox="0 0 560 320"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 mx-auto h-full max-h-[260px] w-full max-w-[540px] select-none sm:max-h-[340px]"
            >
              <g
                transform={`translate(${peakShiftX}, ${peakShiftY})`}
                style={{
                  transition: "transform 480ms cubic-bezier(0.16, 1, 0.3, 1)",
                }}
              >
                <polygon
                  points="40,148 250,24 460,148 460,218 250,94 40,218"
                  fill="#e41613"
                />
                <polygon
                  points="110,244 315,122 520,244 520,312 315,190 110,312"
                  fill="#e41613"
                  fillOpacity="0.92"
                />
              </g>
            </svg>

            <p className="relative z-10 w-full select-none mix-blend-multiply text-[clamp(3.1rem,7.5vw,7rem)] font-medium leading-[0.82] tracking-[-0.045em] text-[#2b2b2b]">
              <span className="block">{chapter.line1}</span>
              <span className="block pl-[18vw] lg:pl-[9vw]">
                {chapter.line2}
              </span>
            </p>
          </div>

          <div className="relative z-10 flex justify-center lg:col-span-5 lg:justify-end">
            <TelemetryCard activeIdx={activeIdx} />
          </div>
        </div>

        {/* Bottom bar: description + link (left) and vertical specs (right) */}
        <div className="relative z-20 flex flex-col justify-between gap-4 sm:flex-row sm:items-end sm:gap-6">
          <div className="max-w-sm space-y-2.5">
            <p className="text-[13.5px] font-medium leading-[1.35] tracking-[-0.01em] text-[#2b2b2b] sm:text-[14px]">
              {chapter.description}
            </p>
            {chapter.external ? (
              <a
                href={chapter.linkHref}
                target="_blank"
                rel="noopener noreferrer"
                className="belay-link text-[12px]"
              >
                {chapter.linkLabel}
              </a>
            ) : chapter.linkHref.startsWith("#") ? (
              <a href={chapter.linkHref} className="belay-link text-[12px]">
                {chapter.linkLabel}
              </a>
            ) : (
              <Link href={chapter.linkHref} className="belay-link text-[12px]">
                {chapter.linkLabel}
              </Link>
            )}
          </div>

          <dl className="grid grid-cols-2 gap-x-6 gap-y-2 sm:flex sm:flex-col sm:items-end sm:gap-y-2 sm:text-right">
            {chapter.specs.map((spec) => (
              <div key={spec.key}>
                <dt className="text-[10px] font-bold uppercase tracking-[0.06em] text-[#555555]">
                  {spec.key}
                </dt>
                <dd className="font-mono text-[12.5px] font-medium text-[#2b2b2b] sm:text-[13px]">
                  {spec.value}
                </dd>
              </div>
            ))}
          </dl>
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
