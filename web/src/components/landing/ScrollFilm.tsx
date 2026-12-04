"use client";

import { useEffect, useRef, useState } from "react";
import { Scene } from "./ScrollFilmScene";

interface Beat {
  id: number;
  eyebrow: string;
  headline: string;
  sub: string;
  eyebrowClass: string;
  dotClass: string;
  staticP: number;
  jumpP: number;
}

const BEATS: readonly Beat[] = [
  {
    id: 1,
    eyebrow: "01 · THE LOAN",
    headline: "You borrow USDC against your AVAX.",
    sub: "Aave tracks it with one number: the health factor.",
    eyebrowClass: "text-emerald-400",
    dotClass: "bg-emerald-400 border-emerald-400",
    staticP: 0.12,
    jumpP: 0.08,
  },
  {
    id: 2,
    eyebrow: "02 · THE DROP",
    headline: "AVAX falls. Your health factor follows.",
    sub: "Below 1.20 you are in the danger zone.",
    eyebrowClass: "text-amber-400",
    dotClass: "bg-amber-400 border-amber-400",
    staticP: 0.37,
    jumpP: 0.34,
  },
  {
    id: 3,
    eyebrow: "03 · WITHOUT RESCUEBID",
    headline: "Under 1.00, Aave liquidates.",
    sub: "The liquidator takes your collateral plus a 5% penalty.",
    eyebrowClass: "text-rose-400",
    dotClass: "bg-rose-400 border-rose-400",
    staticP: 0.56,
    jumpP: 0.54,
  },
  {
    id: 4,
    eyebrow: "04 · WITH RESCUEBID",
    headline: "At your trigger, a keeper steps in first.",
    sub: "It repays part of your debt and earns 0.5–2%. Your loan stays open.",
    eyebrowClass: "text-emerald-400",
    dotClass: "bg-emerald-400 border-emerald-400",
    staticP: 0.81,
    jumpP: 0.78,
  },
  {
    id: 5,
    eyebrow: "05 · REAL, ON FUJI",
    headline: "This rescue happened on Avalanche Fuji.",
    sub: "Live Aave V3, Chainlink price, Circle USDC. Nothing mocked.",
    eyebrowClass: "text-emerald-400",
    dotClass: "bg-emerald-400 border-emerald-400",
    staticP: 0.98,
    jumpP: 0.94,
  },
] as const;

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function getBeatIndex(p: number): number {
  const clamped = clamp01(p);
  if (clamped < 0.18) return 0;
  if (clamped < 0.38) return 1;
  if (clamped < 0.58) return 2;
  if (clamped < 0.82) return 3;
  return 4;
}

const BEAT_BOUNDS: readonly [number, number][] = [
  [0, 0.18],
  [0.18, 0.38],
  [0.38, 0.58],
  [0.58, 0.82],
  [0.82, 1],
];

const CROSSFADE_HALF = 0.015;

function getCaptionStyle(
  p: number,
  index: number,
): { opacity: number; translateY: number; active: boolean } {
  const clamped = clamp01(p);
  const [start, end] = BEAT_BOUNDS[index];

  let opacity = 0;
  let translateY = 0;

  if (index === 0) {
    if (clamped <= end - CROSSFADE_HALF) {
      opacity = 1;
      translateY = 0;
    } else if (clamped < end + CROSSFADE_HALF) {
      const t = (clamped - (end - CROSSFADE_HALF)) / (2 * CROSSFADE_HALF);
      opacity = 1 - t;
      translateY = -8 * t;
    }
  } else if (index === BEATS.length - 1) {
    if (clamped >= start + CROSSFADE_HALF) {
      opacity = 1;
      translateY = 0;
    } else if (clamped > start - CROSSFADE_HALF) {
      const t = (clamped - (start - CROSSFADE_HALF)) / (2 * CROSSFADE_HALF);
      opacity = t;
      translateY = 8 * (1 - t);
    }
  } else {
    if (clamped >= start + CROSSFADE_HALF && clamped <= end - CROSSFADE_HALF) {
      opacity = 1;
      translateY = 0;
    } else if (clamped > start - CROSSFADE_HALF && clamped < start + CROSSFADE_HALF) {
      const t = (clamped - (start - CROSSFADE_HALF)) / (2 * CROSSFADE_HALF);
      opacity = t;
      translateY = 8 * (1 - t);
    } else if (clamped > end - CROSSFADE_HALF && clamped < end + CROSSFADE_HALF) {
      const t = (clamped - (end - CROSSFADE_HALF)) / (2 * CROSSFADE_HALF);
      opacity = 1 - t;
      translateY = -8 * t;
    }
  }

  return {
    opacity: clamp01(opacity),
    translateY,
    active: opacity > 0.005,
  };
}

export function ScrollFilm() {
  const sectionRef = useRef<HTMLElement>(null);
  const lastPRef = useRef(0);
  const [p, setP] = useState(0);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mediaQuery.matches) {
      return;
    }

    let rafId = 0;

    const measure = () => {
      rafId = 0;
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const travel = Math.max(1, rect.height - window.innerHeight);
      const nextP = clamp01(-rect.top / travel);
      if (Math.abs(nextP - lastPRef.current) > 0.0005 || nextP === 0 || nextP === 1) {
        if (nextP !== lastPRef.current) {
          lastPRef.current = nextP;
          setP(nextP);
        }
      }
    };

    const scheduleMeasure = () => {
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(measure);
      }
    };

    // Compute once immediately on mount from current scroll position (and re-check after paint/scroll restoration)
    measure();
    scheduleMeasure();
    window.addEventListener("scroll", scheduleMeasure, { passive: true });
    window.addEventListener("resize", scheduleMeasure, { passive: true });
    window.addEventListener("pageshow", measure, { passive: true });
    window.addEventListener("load", measure, { passive: true });

    return () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener("scroll", scheduleMeasure);
      window.removeEventListener("resize", scheduleMeasure);
      window.removeEventListener("pageshow", measure);
      window.removeEventListener("load", measure);
    };
  }, []);

  const clampedP = clamp01(p);
  const activeBeatIndex = getBeatIndex(clampedP);

  const jumpToBeat = (targetP: number) => {
    const el = sectionRef.current;
    if (!el) return;
    const top = window.scrollY + el.getBoundingClientRect().top;
    const travel = Math.max(1, el.offsetHeight - window.innerHeight);
    window.scrollTo({
      top: top + travel * clamp01(targetP),
      behavior: "smooth",
    });
  };

  return (
    <section
      id="film"
      ref={sectionRef}
      className="relative h-[500vh] border-t border-zinc-800/70 motion-reduce:h-auto"
    >
      {/* Interactive pinned scroll stage (hidden under prefers-reduced-motion: reduce) */}
      <div className="sticky top-0 flex h-[100dvh] w-full items-center motion-reduce:hidden">
        <div className="mx-auto flex h-full w-full max-w-7xl flex-col justify-between gap-4 px-4 pt-16 pb-5 sm:px-6 md:flex-row md:items-center md:gap-8 md:pt-16 md:pb-8 lg:gap-10 lg:px-10">
          {/* Scene: top on mobile, right on desktop */}
          <div className="order-1 flex w-full items-center justify-center md:order-2 md:w-[min(56vw,780px)] md:shrink-0">
            <div className="w-full">
              <Scene p={clampedP} />
            </div>
          </div>

          {/* Caption column: below scene on mobile, left on desktop */}
          <div className="order-2 flex flex-1 flex-col justify-between md:order-1 md:min-w-0 md:justify-center">
            <div className="grid grid-cols-1 grid-rows-1 items-center">
              {BEATS.map((beat, index) => {
                const { opacity, translateY, active } = getCaptionStyle(
                  clampedP,
                  index,
                );
                const isSelected = index === activeBeatIndex;

                return (
                  <div
                    key={beat.id}
                    aria-hidden={!isSelected}
                    style={{
                      opacity,
                      transform: `translateY(${translateY}px)`,
                      visibility: active ? "visible" : "hidden",
                      pointerEvents: active ? "auto" : "none",
                    }}
                    className="col-start-1 row-start-1 space-y-3"
                  >
                    <p
                      className={`font-mono text-xs font-medium uppercase tracking-wider ${beat.eyebrowClass}`}
                    >
                      {beat.eyebrow}
                    </p>
                    <h2 className="text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl lg:text-5xl lg:leading-[1.08]">
                      {beat.headline}
                    </h2>
                    <p className="max-w-md text-sm leading-relaxed text-zinc-300 sm:text-base">
                      {beat.sub}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Mobile progress rail pinned at the very bottom */}
            <div
              className="mt-auto flex items-center justify-center gap-2.5 pt-4 md:hidden"
              role="tablist"
              aria-label="Film beats"
            >
              {BEATS.map((beat, index) => {
                const isActive = index === activeBeatIndex;
                return (
                  <button
                    key={beat.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={beat.eyebrow}
                    onClick={() => jumpToBeat(beat.jumpP)}
                    className={`h-2.5 w-2.5 rounded-full border transition-all ${
                      isActive
                        ? `${beat.dotClass} scale-110`
                        : "border-zinc-700 bg-transparent hover:border-zinc-500"
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {/* Desktop progress rail on the right edge */}
          <div
            className="hidden md:order-3 md:flex md:shrink-0 md:flex-col md:items-center md:gap-3"
            role="tablist"
            aria-label="Film beats"
          >
            {BEATS.map((beat, index) => {
              const isActive = index === activeBeatIndex;
              return (
                <button
                  key={beat.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={beat.eyebrow}
                  onClick={() => jumpToBeat(beat.jumpP)}
                  className={`h-2.5 w-2.5 rounded-full border transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500 ${
                    isActive
                      ? `${beat.dotClass} scale-125`
                      : "border-zinc-700 bg-transparent hover:border-zinc-500"
                  }`}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Reduced-motion fallback: 5 stacked static frames (no pinning) */}
      <div className="mx-auto hidden max-w-6xl space-y-12 px-4 py-16 sm:px-6 motion-reduce:block">
        {BEATS.map((beat) => (
          <div
            key={beat.id}
            className="grid grid-cols-1 items-center gap-6 rounded-2xl border border-zinc-800 bg-zinc-900/30 p-5 md:grid-cols-12 md:gap-10 md:p-8"
          >
            <div className="space-y-3 md:col-span-5">
              <p
                className={`font-mono text-xs font-medium uppercase tracking-wider ${beat.eyebrowClass}`}
              >
                {beat.eyebrow}
              </p>
              <h2 className="text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">
                {beat.headline}
              </h2>
              <p className="text-sm leading-relaxed text-zinc-300 sm:text-base">
                {beat.sub}
              </p>
            </div>
            <div className="md:col-span-7">
              <div className="aspect-[4/3] w-full">
                <Scene p={beat.staticP} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
