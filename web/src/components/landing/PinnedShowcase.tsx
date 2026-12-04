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

function SculpturalTensionArcs({ p }: { p: number }) {
  const sag = lerp(52, -38, p);
  const tension = Math.sin(p * Math.PI) * 34;
  const anchorX = lerp(690, 910, smoothstep(0.1, 0.9, p));
  const anchorY = lerp(218, 174, p) - tension * 0.35;

  return (
    <svg
      viewBox="0 0 1200 420"
      fill="none"
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 top-1/2 z-0 h-auto w-full -translate-y-1/2 select-none opacity-35 mix-blend-multiply"
    >
      <path
        d={`M -40 ${250 + sag * 0.5} C 320 ${290 + tension}, 680 ${130 - tension * 0.6}, 1240 ${168 - sag * 0.45}`}
        stroke="#2b2b2b"
        strokeWidth="1.15"
      />
      <path
        d={`M -40 ${305 + sag * 0.3} C 380 ${210 + tension * 0.7}, 760 ${310 - tension * 0.5}, 1240 ${235 - sag * 0.35}`}
        stroke="#2b2b2b"
        strokeWidth="0.7"
        strokeOpacity="0.65"
      />
      <path
        d={`M 180 ${110 - sag * 0.25} Q 680 ${260 + tension * 0.8}, 1240 ${118 + sag * 0.2}`}
        stroke="#2b2b2b"
        strokeWidth="0.7"
        strokeOpacity="0.45"
      />
      <circle cx={anchorX} cy={anchorY} r="3.5" fill="#e41613" />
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

  // Determine dominant chapter for nav highlight
  const motions = CHAPTERS.map((_, idx) => getChapterMotion(p, idx));
  let activeIdx = 0;
  for (let i = 1; i < motions.length; i++) {
    if (motions[i].weight > motions[activeIdx].weight) activeIdx = i;
  }

  // Two separated right-edge crimson sloped architectural planes with guaranteed clean gap
  const upperY = lerp(32, -48, p);
  const lowerY = lerp(24, -36, p);

  return (
    <section
      id="walkthrough"
      ref={sectionRef}
      className="relative z-10 h-[460vh] bg-[#d5d5d5] text-[#2b2b2b] motion-reduce:h-auto"
    >
      {/* Interactive pinned stone-grey stage */}
      <div className="sticky top-0 flex h-[100dvh] w-full flex-col justify-between overflow-hidden px-5 pt-[88px] pb-5 sm:px-12 sm:pt-[96px] sm:pb-10 motion-reduce:hidden">
        {/* Desktop two separated right-edge crimson sloped architectural planes */}
        <svg
          viewBox="0 0 700 900"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-0 z-0 hidden h-full w-[46vw] select-none sm:block"
        >
          <polygon
            points={`0,${235 + upperY} 375,${105 + upperY} 700,${205 + upperY} 700,${340 + upperY} 0,${340 + upperY}`}
            fill="#e41613"
          />
          <polygon
            points={`0,${620 + lowerY} 375,${490 + lowerY} 700,${590 + lowerY} 700,900 0,900`}
            fill="#e41613"
          />
        </svg>

        {/* Mobile crimson sloped band anchored behind bottom specs */}
        <svg
          viewBox="0 0 400 220"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-[168px] w-full select-none sm:hidden"
        >
          <polygon points="0,30 200,0 400,30 400,220 0,220" fill="#e41613" />
        </svg>

        {/* Top bar: uncluttered chapter list */}
        <div className="relative z-20 flex items-start justify-between">
          <nav
            aria-label="Walkthrough stages"
            className="flex flex-wrap items-center gap-x-5 gap-y-1.5 sm:flex-col sm:items-start"
          >
            {CHAPTERS.map((item, idx) => {
              const isActive = idx === activeIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => jumpToChapter(item.jumpP)}
                  className={`cursor-pointer whitespace-nowrap text-left text-[13px] font-medium tracking-[-0.01em] transition-opacity duration-300 ${
                    isActive
                      ? "text-[#2b2b2b] opacity-100"
                      : "text-[#2b2b2b] opacity-35 hover:opacity-75"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Center stage: subtle sculptural tension arcs + monumental staggered display titles */}
        <div className="relative z-10 my-auto flex w-full items-center">
          <SculpturalTensionArcs p={p} />

          <div className="relative h-[132px] w-full sm:h-[290px]">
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
                  <p className="w-full max-w-[1220px] select-none text-[clamp(3.3rem,11vw,10.5rem)] font-medium leading-[0.78] tracking-[-0.045em] text-[#2b2b2b]">
                    <span className="block">{ch.line1}</span>
                    <span className="block pl-[16vw] sm:pl-[24vw]">
                      {ch.line2}
                    </span>
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom bar: sequential description/link (left) and vertical specs (right over crimson plane) */}
        <div className="relative z-20 grid grid-cols-1 items-end gap-11 sm:grid-cols-12 sm:gap-6">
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
                  className="absolute inset-x-0 bottom-0 max-w-xs space-y-2.5"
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

          <div className="relative min-h-[116px] sm:col-span-6 sm:min-h-[160px]">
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
                  className="absolute inset-x-0 bottom-0 grid grid-cols-2 gap-x-4 gap-y-2 sm:flex sm:flex-col sm:items-end sm:gap-y-2.5 sm:text-right"
                >
                  {ch.specs.map((spec) => (
                    <div key={spec.key}>
                      <dt className="text-[10px] font-bold uppercase tracking-[0.07em] text-white/75">
                        {spec.key}
                      </dt>
                      <dd className="text-[13px] font-medium tabular-nums tracking-[-0.01em] text-white sm:text-[14px]">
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
        {CHAPTERS.map((item) => (
          <div
            key={item.id}
            className="mx-auto grid max-w-[1320px] grid-cols-1 gap-8 border border-[#2b2b2b]/20 bg-[#e2e2e2] p-6 sm:p-10 md:grid-cols-12"
          >
            <div className="space-y-4 md:col-span-7">
              <p className="text-[12px] font-medium tracking-[-0.01em] text-[#555555]">
                {item.label}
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
                  <dt className="text-[10px] font-bold uppercase tracking-[0.07em] text-[#555555]">
                    {spec.key}
                  </dt>
                  <dd className="text-sm font-medium tabular-nums text-[#2b2b2b]">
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
