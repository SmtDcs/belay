"use client";

import { useEffect, useRef } from "react";

interface RidgeLayer {
  baseY: number;
  amp: number;
  freq: number;
  phase: number;
  peakX: number;
  peakHeight: number;
  peakWidth: number;
  fillTop: string;
  fillBottom: string;
  ridgeStroke: string;
}

const RIDGES: readonly RidgeLayer[] = [
  {
    baseY: 0.54,
    amp: 0.035,
    freq: 3.1,
    phase: 0.4,
    peakX: 0.62,
    peakHeight: 0.28,
    peakWidth: 0.24,
    fillTop: "#dcdcdc",
    fillBottom: "#efefef",
    ridgeStroke: "rgba(43, 43, 43, 0.07)",
  },
  {
    baseY: 0.62,
    amp: 0.042,
    freq: 4.3,
    phase: 1.9,
    peakX: 0.56,
    peakHeight: 0.26,
    peakWidth: 0.21,
    fillTop: "#cbcbcb",
    fillBottom: "#e5e5e5",
    ridgeStroke: "rgba(43, 43, 43, 0.11)",
  },
  {
    baseY: 0.72,
    amp: 0.036,
    freq: 5.2,
    phase: 3.2,
    peakX: 0.66,
    peakHeight: 0.21,
    peakWidth: 0.22,
    fillTop: "#b8b8b8",
    fillBottom: "#dcdcdc",
    ridgeStroke: "rgba(43, 43, 43, 0.15)",
  },
];

interface CloudBank {
  xRatio: number;
  yRatio: number;
  rxRatio: number;
  ryRatio: number;
  speed: number;
  alpha: number;
}

const CLOUDS: readonly CloudBank[] = [
  { xRatio: 0.18, yRatio: 0.68, rxRatio: 0.34, ryRatio: 0.11, speed: 0.008, alpha: 0.68 },
  { xRatio: 0.55, yRatio: 0.72, rxRatio: 0.38, ryRatio: 0.12, speed: -0.006, alpha: 0.72 },
  { xRatio: 0.82, yRatio: 0.64, rxRatio: 0.3, ryRatio: 0.1, speed: 0.005, alpha: 0.62 },
  { xRatio: 0.36, yRatio: 0.8, rxRatio: 0.42, ryRatio: 0.13, speed: 0.007, alpha: 0.82 },
  { xRatio: 0.72, yRatio: 0.84, rxRatio: 0.44, ryRatio: 0.14, speed: -0.005, alpha: 0.86 },
];

function ridgeY(xNorm: number, layer: RidgeLayer, timeShift: number): number {
  const dist = (xNorm - layer.peakX) / layer.peakWidth;
  const peak = layer.peakHeight * Math.exp(-dist * dist * 1.65);
  const crag =
    Math.sin(xNorm * Math.PI * layer.freq + layer.phase) * layer.amp +
    Math.cos(xNorm * Math.PI * (layer.freq * 2.1) + layer.phase * 1.4) *
      (layer.amp * 0.42);
  const drift = Math.sin(xNorm * 6 + timeShift * 0.15) * 0.003;
  return layer.baseY - peak + crag + drift;
}

export function MountainCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let width = 0;
    let height = 0;
    let rafId = 0;
    let running = false;
    const startTime = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawFrame = (elapsedSec: number, scrollY: number) => {
      const fadeEnd = Math.max(1, height * 1.65);
      const opacity = Math.max(0, Math.min(1, 1 - scrollY / fadeEnd));
      canvas.style.opacity = opacity.toFixed(3);
      if (opacity <= 0.01) return opacity;

      ctx.clearRect(0, 0, width, height);

      // Subtle architectural atmospheric base gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, "#ffffff");
      skyGrad.addColorStop(0.55, "#fafafa");
      skyGrad.addColorStop(1, "#f2f2f2");
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // Subtle contour grid hairlines behind peak
      ctx.strokeStyle = "rgba(43, 43, 43, 0.035)";
      ctx.lineWidth = 1;
      const step = Math.max(96, Math.round(width / 12));
      for (let gx = step; gx < width; gx += step) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, height);
        ctx.stroke();
      }

      const parallaxShift = Math.min(height * 0.14, scrollY * 0.09);

      // Layered Alpine ridges
      const segments = 96;
      RIDGES.forEach((layer, idx) => {
        const yOffset = parallaxShift * (0.4 + idx * 0.25);

        ctx.beginPath();
        for (let i = 0; i <= segments; i++) {
          const xNorm = i / segments;
          const x = xNorm * width;
          const y = ridgeY(xNorm, layer, elapsedSec) * height - yOffset;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.lineTo(width, height + 40);
        ctx.lineTo(0, height + 40);
        ctx.closePath();

        const fillGrad = ctx.createLinearGradient(
          0,
          (layer.baseY - layer.peakHeight) * height,
          0,
          height,
        );
        fillGrad.addColorStop(0, layer.fillTop);
        fillGrad.addColorStop(1, layer.fillBottom);
        ctx.fillStyle = fillGrad;
        ctx.fill();

        // Crisp sunlit edge line along the ridge crest
        ctx.beginPath();
        for (let i = 0; i <= segments; i++) {
          const xNorm = i / segments;
          const x = xNorm * width;
          const y = ridgeY(xNorm, layer, elapsedSec) * height - yOffset;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = layer.ridgeStroke;
        ctx.lineWidth = 1;
        ctx.stroke();

        // Subtle crimson survey elevation marker on the primary peak crest
        if (idx === 1) {
          const summitX = layer.peakX * width;
          const summitY =
            ridgeY(layer.peakX, layer, elapsedSec) * height - yOffset;
          ctx.strokeStyle = "rgba(228, 22, 19, 0.38)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(summitX, summitY - 14);
          ctx.lineTo(summitX, summitY + 6);
          ctx.stroke();

          ctx.fillStyle = "#e41613";
          ctx.beginPath();
          ctx.arc(summitX, summitY, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Soft drifting cloud-sea mist across the lower mountain slopes
      for (const cloud of CLOUDS) {
        const shift = ((elapsedSec * cloud.speed) % 1.4 + 1.4) % 1.4 - 0.2;
        const cx = ((cloud.xRatio + shift) % 1.3 - 0.15) * width;
        const cy = cloud.yRatio * height - parallaxShift * 0.55;
        const rx = cloud.rxRatio * Math.max(width, 640);
        const ry = cloud.ryRatio * Math.max(height, 560);

        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, ry / rx);
        const mist = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
        mist.addColorStop(0, `rgba(255, 255, 255, ${cloud.alpha})`);
        mist.addColorStop(0.55, `rgba(255, 255, 255, ${cloud.alpha * 0.5})`);
        mist.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = mist;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Clean white wash at the very bottom edge to blend into Section 3
      const bottomWash = ctx.createLinearGradient(0, height * 0.78, 0, height);
      bottomWash.addColorStop(0, "rgba(255, 255, 255, 0)");
      bottomWash.addColorStop(1, "rgba(255, 255, 255, 0.92)");
      ctx.fillStyle = bottomWash;
      ctx.fillRect(0, height * 0.78, width, height * 0.22);

      return opacity;
    };

    const tick = (now: number) => {
      if (document.hidden) {
        running = false;
        rafId = 0;
        return;
      }
      const elapsedSec = (now - startTime) / 1000;
      const opacity = drawFrame(elapsedSec, window.scrollY);
      if (opacity > 0.01 && !reducedMotion) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        running = false;
        rafId = 0;
      }
    };

    const ensureRunning = () => {
      const fadeEnd = Math.max(1, height * 1.65);
      const opacity = Math.max(0, Math.min(1, 1 - window.scrollY / fadeEnd));
      if (reducedMotion) {
        drawFrame(0, window.scrollY);
        return;
      }
      if (opacity > 0.01 && !running && !document.hidden) {
        running = true;
        rafId = window.requestAnimationFrame(tick);
      } else if (opacity <= 0.01) {
        canvas.style.opacity = "0";
      }
    };

    const onResize = () => {
      resize();
      drawFrame((performance.now() - startTime) / 1000, window.scrollY);
      ensureRunning();
    };

    resize();
    drawFrame(0, window.scrollY);
    ensureRunning();

    window.addEventListener("scroll", ensureRunning, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    document.addEventListener("visibilitychange", ensureRunning);

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", ensureRunning);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", ensureRunning);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
}
