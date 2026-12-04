"use client";

import { useEffect, type ReactNode } from "react";
import Lenis from "lenis";

export interface ScrollToDetail {
  target: string | number;
  offset?: number;
}

export function SmoothScroll({ children }: { children: ReactNode }) {
  useEffect(() => {
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reducedMotion) {
      return;
    }

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = window.requestAnimationFrame(raf);
    };
    rafId = window.requestAnimationFrame(raf);

    const handleClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest<HTMLAnchorElement>('a[href^="#"]');
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href || href === "#") return;
      const el = document.querySelector<HTMLElement>(href);
      if (!el) return;
      event.preventDefault();
      const offset = href === "#walkthrough" ? 0 : -72;
      lenis.scrollTo(el, { offset });
    };

    const handleCustomScroll = (event: Event) => {
      const custom = event as CustomEvent<ScrollToDetail>;
      if (!custom.detail) return;
      lenis.scrollTo(custom.detail.target, {
        offset: custom.detail.offset ?? 0,
      });
    };

    document.addEventListener("click", handleClick);
    window.addEventListener("belay:scrollto", handleCustomScroll);

    return () => {
      document.removeEventListener("click", handleClick);
      window.removeEventListener("belay:scrollto", handleCustomScroll);
      window.cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  return <>{children}</>;
}
