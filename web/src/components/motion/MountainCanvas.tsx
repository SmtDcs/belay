"use client";

import { useEffect, useRef } from "react";

const VERT_SRC = `
attribute vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision highp float;

uniform vec2 uResolution;
uniform float uTime;
uniform float uScroll;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = rot * p * 2.03 + vec2(17.1, 31.7);
    a *= 0.5;
  }
  return v;
}

float ridged1D(float x) {
  float sum = 0.0;
  float amp = 0.55;
  float freq = 1.0;
  float weight = 1.0;
  for (int i = 0; i < 5; i++) {
    float n = 1.0 - abs(noise(vec2(x * freq, 3.7 * float(i) + 1.2)) * 2.0 - 1.0);
    n = n * n * weight;
    weight = clamp(n * 1.4, 0.2, 1.0);
    sum += n * amp;
    freq *= 2.15;
    amp *= 0.48;
  }
  return sum;
}

float distantRidgeH(float x) {
  float ridge = ridged1D(x * 3.4 + 2.1);
  return 0.34 + ridge * 0.14;
}

float mainPeakH(float x, float peakX, float parallax) {
  float dx = (x - peakX) / 0.22;
  float shoulder = exp(-dx * dx * 1.35);
  // Slight asymmetric summit spine (steeper drop to the right)
  float asymDx = (x - peakX) / (x < peakX ? 0.16 : 0.12);
  float spire = exp(-asymDx * asymDx * 1.45);
  // Secondary left ridge spur
  float leftDx = (x - (peakX - 0.36)) / 0.22;
  float leftSpur = exp(-leftDx * leftDx * 1.2) * 0.12;

  float crag = ridged1D(x * 7.2 + 0.65);
  float micro = ridged1D(x * 22.0 + 4.3) * 0.024;

  float baseH = 0.22 + leftSpur + shoulder * 0.18 + spire * 0.24;
  float jagged = (crag - 0.35) * (0.09 + 0.16 * shoulder) + micro * (0.3 + 0.7 * shoulder);
  return baseH + jagged + parallax;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution.xy;
  float parallax = clamp(uScroll / max(1.0, uResolution.y), 0.0, 1.5) * 0.06;
  float peakX = uResolution.x < 640.0 ? 0.62 : 0.69;

  // Crisp studio atmospheric sky
  vec3 col = mix(vec3(0.925), vec3(0.972), smoothstep(0.15, 0.95, uv.y));

  // Distant hazy Alpine range across the horizon
  float distH = distantRidgeH(uv.x) + parallax * 0.45;
  if (uv.y < distH) {
    float dShade = 0.89 + 0.04 * smoothstep(distH - 0.15, distH, uv.y);
    float ridgeTex = fbm(vec2(uv.x * 18.0, uv.y * 22.0));
    dShade -= ridgeTex * 0.03;
    col = mix(col, vec3(dShade), 0.85);
  }

  // Primary craggy Alpine peak on the right
  float h0 = mainPeakH(uv.x, peakX, parallax);
  if (uv.y < h0) {
    float eps = 0.0045;
    float hR = mainPeakH(uv.x + eps, peakX, parallax);
    float slope = (hR - h0) / eps;

    // Depth below crest for directional rock & snow ridges
    float depth = clamp((h0 - uv.y) * 5.2, 0.0, 1.0);
    float rockDetail = fbm(vec2(uv.x * 34.0 + depth * 1.4, (uv.y - parallax) * 28.0));
    float strata = ridged1D(uv.x * 16.0 + depth * 2.2);

    // Sunlit left faces, cool slate-charcoal shadowed right cliffs
    float lit = clamp(0.58 - slope * 0.36, 0.0, 1.0);
    float shadowFace = mix(0.62, 0.91, lit);
    float rockShade = shadowFace - (1.0 - rockDetail) * 0.18 + (strata - 0.5) * 0.11;

    // Snow highlight along the upper ridge crest
    float crestSnow = smoothstep(0.06, 0.0, h0 - uv.y) * smoothstep(-0.3, 0.4, lit);
    rockShade = mix(rockShade, 0.96, crestSnow * 0.72);

    // Subtle atmospheric perspective at lower altitude
    float altFade = smoothstep(0.14, 0.48, uv.y);
    vec3 peakCol = mix(vec3(0.90), vec3(clamp(rockShade, 0.52, 0.97)), altFade);
    col = peakCol;
  }

  // Volumetric drifting cloud sea hugging the lower mountain slopes
  float cloudMaskBand = smoothstep(0.54, 0.14, uv.y);
  float c1 = fbm(vec2(uv.x * 3.1 - uTime * 0.014, uv.y * 5.5 - parallax * 2.0));
  float c2 = fbm(vec2(uv.x * 5.8 + uTime * 0.009 + 4.2, uv.y * 8.2 + 1.7));
  float cloudDensity = smoothstep(0.38, 0.78, (c1 * 0.62 + c2 * 0.38) + cloudMaskBand * 0.42);
  cloudDensity *= smoothstep(0.56, 0.22, uv.y);
  col = mix(col, vec3(0.992), cloudDensity * 0.92);

  // Seamless white mist wash at the bottom edge into Section 3
  float bottomWash = smoothstep(0.16, 0.0, uv.y);
  col = mix(col, vec3(1.0), bottomWash * 0.96);

  // Subtle monochrome photographic film grain
  float grain = (hash21(gl_FragCoord.xy + fract(uTime * 0.5) * 37.0) - 0.5) * 0.024;
  col = clamp(col + grain, 0.0, 1.0);

  gl_FragColor = vec4(col, 1.0);
}
`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function MountainCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const gl =
      canvas.getContext("webgl2", { antialias: false, powerPreference: "low-power" }) ??
      canvas.getContext("webgl", { antialias: false, powerPreference: "low-power" });

    let width = 0;
    let height = 0;
    let rafId = 0;
    let running = false;
    const startTime = performance.now();

    if (gl) {
      const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
      const program = vs && fs ? gl.createProgram() : null;

      if (vs && fs && program) {
        gl.attachShader(program, vs);
        gl.attachShader(program, fs);
        gl.linkProgram(program);

        if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
          const buffer = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
            gl.STATIC_DRAW,
          );

          const aPos = gl.getAttribLocation(program, "aPos");
          const uResolution = gl.getUniformLocation(program, "uResolution");
          const uTime = gl.getUniformLocation(program, "uTime");
          const uScroll = gl.getUniformLocation(program, "uScroll");

          const resize = () => {
            const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
            width = window.innerWidth;
            height = window.innerHeight;
            canvas.width = Math.floor(width * dpr);
            canvas.height = Math.floor(height * dpr);
            gl.viewport(0, 0, canvas.width, canvas.height);
          };

          const renderGL = (elapsedSec: number, scrollY: number) => {
            const fadeEnd = Math.max(1, height * 1.65);
            const opacity = Math.max(0, Math.min(1, 1 - scrollY / fadeEnd));
            canvas.style.opacity = opacity.toFixed(3);
            if (opacity <= 0.01) return opacity;

            gl.useProgram(program);
            gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
            gl.enableVertexAttribArray(aPos);
            gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
            gl.uniform2f(uResolution, canvas.width, canvas.height);
            gl.uniform1f(uTime, elapsedSec);
            gl.uniform1f(uScroll, scrollY);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            return opacity;
          };

          const tick = (now: number) => {
            if (document.hidden) {
              running = false;
              rafId = 0;
              return;
            }
            const elapsedSec = (now - startTime) / 1000;
            const opacity = renderGL(elapsedSec, window.scrollY);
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
              renderGL(0, window.scrollY);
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
            renderGL((performance.now() - startTime) / 1000, window.scrollY);
            ensureRunning();
          };

          resize();
          renderGL(0, window.scrollY);
          ensureRunning();

          window.addEventListener("scroll", ensureRunning, { passive: true });
          window.addEventListener("resize", onResize, { passive: true });
          document.addEventListener("visibilitychange", ensureRunning);

          return () => {
            if (rafId !== 0) window.cancelAnimationFrame(rafId);
            window.removeEventListener("scroll", ensureRunning);
            window.removeEventListener("resize", onResize);
            document.removeEventListener("visibilitychange", ensureRunning);
            gl.deleteBuffer(buffer);
            gl.deleteProgram(program);
            gl.deleteShader(vs);
            gl.deleteShader(fs);
          };
        }
      }
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      if (program) gl.deleteProgram(program);
    }

    // Minimal Canvas 2D fallback if WebGL is unavailable
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize2D = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw2D = () => {
      const fadeEnd = Math.max(1, height * 1.65);
      const opacity = Math.max(0, Math.min(1, 1 - window.scrollY / fadeEnd));
      canvas.style.opacity = opacity.toFixed(3);
      if (opacity <= 0.01) return;
      const g = ctx.createLinearGradient(0, 0, 0, height);
      g.addColorStop(0, "#f9f9f9");
      g.addColorStop(1, "#ffffff");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
    };

    resize2D();
    draw2D();
    window.addEventListener("scroll", draw2D, { passive: true });
    window.addEventListener("resize", () => {
      resize2D();
      draw2D();
    });
    return () => {
      window.removeEventListener("scroll", draw2D);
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
