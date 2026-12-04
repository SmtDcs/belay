"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BelayMark } from "./BelayMark";

const NAV_LINKS = [
  { href: "#walkthrough", label: "Walkthrough", external: false },
  { href: "#simulator", label: "Simulator", external: false },
  { href: "#security", label: "Security", external: false },
  {
    href: "https://github.com/SmtDcs/rescuebid",
    label: "GitHub",
    external: true,
  },
] as const;

export function LandingNav() {
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const lastYRef = useRef(0);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 24);
      if (y > 140 && y > lastYRef.current + 6) {
        setHidden(true);
      } else if (y < lastYRef.current - 6 || y <= 140) {
        setHidden(false);
      }
      lastYRef.current = y;
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-50 -mb-[72px] h-[72px] border-b border-[#2b2b2b]/20 transition-[transform,background-color] duration-500 ease-[cubic-bezier(0.5,1,0.89,1)] motion-reduce:transition-none ${
        scrolled ? "bg-white/95 backdrop-blur-sm" : "bg-transparent"
      } ${hidden ? "-translate-y-full pointer-events-none" : "translate-y-0 pointer-events-auto"}`}
    >
      <div className="flex h-full w-full items-center justify-between">
        <Link
          href="/"
          className="group flex h-full shrink-0 items-center gap-2.5 pl-5 pr-4 transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#e41613] sm:pl-9"
        >
          <BelayMark className="h-5 w-5 text-[#2b2b2b]" />
          <span className="text-[15px] font-medium tracking-[-0.03em] text-[#2b2b2b]">
            Belay
          </span>
        </Link>

        <nav
          aria-label="Primary"
          className="hidden items-center gap-8 text-[14px] font-medium tracking-[-0.02em] text-[#2b2b2b] md:flex"
        >
          {NAV_LINKS.map((item) =>
            item.external ? (
              <a
                key={item.label}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="belay-link-hover transition-colors hover:text-[#2b2b2b]"
              >
                {item.label}
              </a>
            ) : (
              <a
                key={item.label}
                href={item.href}
                className="belay-link-hover transition-colors hover:text-[#2b2b2b]"
              >
                {item.label}
              </a>
            ),
          )}
        </nav>

        <div className="flex h-full shrink-0 items-stretch">
          <span className="hidden items-center border-l border-[#2b2b2b]/20 px-5 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#6e6e6e] sm:flex">
            FUJI
          </span>
          <Link
            href="/app"
            className="flex h-full items-center justify-center rounded-none bg-[#2b2b2b] px-5 text-[13px] font-medium tracking-[-0.01em] text-white transition-colors duration-300 hover:bg-[#1a1a1a] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#e41613] sm:px-7"
          >
            Launch App
          </Link>
        </div>
      </div>
    </header>
  );
}
