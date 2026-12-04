"use client";

import { useEffect, useMemo, useRef, useState } from "react";

interface WordFillTextProps {
  text: string;
  highlight?: string;
  as?: "h2" | "p";
  className?: string;
}

export function WordFillText({
  text,
  highlight,
  as = "h2",
  className = "",
}: WordFillTextProps) {
  const ref = useRef<HTMLHeadingElement & HTMLParagraphElement>(null);
  const [progress, setProgress] = useState(0);

  const tokens = useMemo(() => {
    const words = text.split(/\s+/).filter(Boolean);
    const hlLower = highlight?.toLowerCase();
    return words.map((word, idx) => {
      const stripped = word.replace(/[^a-z0-9]/gi, "").toLowerCase();
      return {
        word,
        idx,
        isHighlight: Boolean(hlLower && stripped === hlLower),
      };
    });
  }, [text, highlight]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    let rafId = 0;

    const measure = () => {
      rafId = 0;
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const start = vh * 0.88;
      const end = vh * 0.34;
      const raw = (start - rect.top) / Math.max(1, start - end);
      const clamped = Math.min(1, Math.max(0, raw));
      setProgress((prev) =>
        Math.abs(prev - clamped) > 0.008 || clamped === 0 || clamped === 1
          ? clamped
          : prev,
      );
    };

    const schedule = () => {
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(measure);
      }
    };

    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  const Tag = as;

  return (
    <Tag ref={ref} aria-label={text} className={className}>
      {tokens.map((token, index) => {
        const threshold = tokens.length > 1 ? index / (tokens.length - 1) : 0;
        const wordFill = Math.min(
          1,
          Math.max(0, (progress * 1.18 - threshold * 0.85) / 0.33),
        );
        const activeColor = token.isHighlight ? "#e41613" : "#2b2b2b";
        const mutedColor = token.isHighlight
          ? "rgba(228, 22, 19, 0.3)"
          : "#b5b5b5";

        return (
          <span key={`${token.word}-${index}`} aria-hidden="true">
            <span
              className={`inline-block transition-colors duration-300 ease-out motion-reduce:transition-none ${
                token.isHighlight
                  ? "motion-reduce:!text-[#e41613]"
                  : "motion-reduce:!text-[#2b2b2b]"
              }`}
              style={{
                color: wordFill > 0.55 ? activeColor : mutedColor,
              }}
            >
              {token.word}
            </span>
            {index < tokens.length - 1 ? " " : ""}
          </span>
        );
      })}
    </Tag>
  );
}
