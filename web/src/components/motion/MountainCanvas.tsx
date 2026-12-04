"use client";

// Alpine peak photography: Ama Dablam (Unsplash photo-1454496522488-7a8e488e8606, Unsplash License).

import { useEffect, useRef, useState } from "react";

const VERT_SRC = `
attribute vec2 aPosition;
varying vec2 vUv;

void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision highp float;

varying vec2 vUv;

uniform sampler2D uTexture;
uniform vec2 uResolution;
uniform vec2 uTexSize;
uniform vec2 uMouse;
uniform float uTime;
uniform float uScroll;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 41.3);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm4(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.03 + vec2(13.7, 7.4);
    a *= 0.5;
  }
  return v;
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = rot * p * 2.03 + vec2(17.3, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  float screenAspect = uResolution.x / max(1.0, uResolution.y);
  float texAspect = uTexSize.x / max(1.0, uTexSize.y);

  vec2 coverScale = vec2(1.0);
  if (screenAspect > texAspect) {
    coverScale.y = texAspect / screenAspect;
  } else {
    coverScale.x = screenAspect / texAspect;
  }

  float isDesktop = step(768.0, uResolution.x);
  float zoom = mix(
    mix(1.12, 1.24, uScroll),
    mix(1.22, 1.34, uScroll),
    isDesktop
  );

  vec2 anchor = mix(
    vec2(0.455, 0.50 + uScroll * 0.03),
    vec2(0.425 + uScroll * 0.028, 0.465 + uScroll * 0.045),
    isDesktop
  );

  vec2 parallax = uMouse * vec2(0.014, 0.008);
  vec2 uv = anchor + ((vUv - 0.5) * coverScale) / zoom - parallax;
  uv = clamp(uv, 0.002, 0.998);

  // Sample photo and convert to high-key monochrome
  vec3 tex = texture2D(uTexture, uv).rgb;
  float luma = dot(tex, vec3(0.299, 0.587, 0.114));

  // Lift blue sky channels cleanly into pale overcast mist
  float blueSky = clamp((tex.b - tex.r) * 3.1, 0.0, 1.0) * smoothstep(0.42, 0.78, luma);
  float lifted = clamp(luma + blueSky * 0.30, 0.0, 1.0);

  // Crisp granite-vs-snow separation so moving cloud layers stand out clearly
  float peakTone = mix(0.42, 0.968, smoothstep(0.14, 0.92, lifted));
  float skyMask = smoothstep(0.66, 0.90, lifted) * smoothstep(0.38, 0.72, vUv.y);

  // Soft top atmospheric fade so summit clears cleanly beneath the header
  float topHaze = smoothstep(0.84, 0.99, vUv.y);
  peakTone = mix(peakTone, 0.965, topHaze * 0.85);

  vec2 aspectUv = vec2(vUv.x * clamp(screenAspect, 0.75, 1.85), vUv.y);

  // Layer A: High-altitude sky stratus clouds drifting behind the peak
  float stratusBase = fbm4(aspectUv * vec2(1.35, 3.1) + vec2(-uTime * 0.055, uTime * 0.006));
  float stratusDetail = fbm4(aspectUv * vec2(2.6, 4.8) + vec2(-uTime * 0.038, -uTime * 0.004) + stratusBase * 0.45);
  float stratusAlpha = smoothstep(0.42, 0.78, stratusBase * 0.65 + stratusDetail * 0.35) * skyMask * 0.72;
  float stratusShade = mix(0.85, 0.985, smoothstep(0.32, 0.78, stratusDetail));
  float col = mix(peakTone, stratusShade, stratusAlpha);

  // Layer B: Billowing volumetric valley cloud sea rolling across the lower/mid slopes
  vec2 w1 = vec2(-uTime * 0.115, -uTime * 0.010);
  vec2 w2 = vec2(-uTime * 0.068, uTime * 0.016);
  vec2 q = vec2(
    fbm4(aspectUv * 2.1 + w1),
    fbm4(aspectUv * 2.1 + vec2(5.2, 1.3) + w2)
  );
  float d0 = fbm(aspectUv * 2.75 + q * 0.95 + w1 * 0.85);
  float dLight = fbm((aspectUv + vec2(-0.045, 0.055)) * 2.75 + q * 0.95 + w1 * 0.85);
  float lit = clamp(0.56 + (d0 - dLight) * 4.2, 0.0, 1.0);
  float cloudShade = mix(0.79, 0.996, smoothstep(0.12, 0.88, lit));

  float upperCurl = 0.68 + (q.x - 0.5) * 0.16;
  float valleyEnv = smoothstep(0.06, 0.20, vUv.y) * (1.0 - smoothstep(0.34, upperCurl, vUv.y));
  float valleyLow = 1.0 - smoothstep(0.06, 0.32, vUv.y);
  float valleyEnvelope = clamp(max(valleyEnv, valleyLow * 0.95), 0.0, 1.0);
  float cloudAlpha = clamp(smoothstep(0.30, 0.74, d0 + valleyEnvelope * 0.48) * valleyEnvelope * 1.32, 0.0, 0.96);
  col = mix(col, cloudShade, cloudAlpha);

  // Layer C: Fast foreground mist wisps & wind-blown summit spindrift
  float wispNoise = fbm4(aspectUv * vec2(2.4, 4.2) + vec2(-uTime * 0.185, uTime * 0.008) + vec2(q.y * 0.6, 0.0));
  float wispBand = smoothstep(0.22, 0.36, vUv.y) * (1.0 - smoothstep(0.48, 0.64, vUv.y));
  float wispAlpha = smoothstep(0.48, 0.80, wispNoise) * wispBand * 0.52;
  col = mix(col, 0.985, wispAlpha);

  float spindriftNoise = fbm4(aspectUv * vec2(3.6, 5.2) + vec2(-uTime * 0.22, -uTime * 0.018));
  float spindriftMask = smoothstep(0.46, 0.62, vUv.x) * (1.0 - smoothstep(0.84, 0.96, vUv.x))
    * smoothstep(0.54, 0.63, vUv.y) * (1.0 - smoothstep(0.72, 0.82, vUv.y));
  float spindriftAlpha = smoothstep(0.52, 0.82, spindriftNoise) * spindriftMask * 0.46;
  col = mix(col, 0.992, spindriftAlpha);

  // Gentle left-side mist veil behind hero display typography on desktop
  float leftVeil = isDesktop * (1.0 - smoothstep(0.06, 0.44, vUv.x)) * smoothstep(0.18, 0.78, vUv.y) * (1.0 - uScroll * 0.45);
  col = mix(col, 0.965, leftVeil * 0.28);

  // Seamless white base dissolve into About / KPI white canvas
  float bottomFade = 1.0 - smoothstep(0.0, 0.14, vUv.y);
  col = mix(col, 1.0, bottomFade);

  // Subtle photographic monochrome film grain
  float grain = (hash21(gl_FragCoord.xy + fract(uTime * 0.25) * 47.0) - 0.5) * 0.014;
  col = clamp(col + grain, 0.0, 1.0);

  gl_FragColor = vec4(vec3(col), 1.0);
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
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [webglReady, setWebglReady] = useState(false);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "high-performance",
    });
    if (!gl) return;

    const vert = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const frag = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vert || !frag) {
      if (vert) gl.deleteShader(vert);
      if (frag) gl.deleteShader(frag);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vert);
      gl.deleteShader(frag);
      return;
    }
    gl.attachShader(program, vert);
    gl.attachShader(program, frag);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vert);
      gl.deleteShader(frag);
      return;
    }

    const buffer = gl.createBuffer();
    if (!buffer) {
      gl.deleteProgram(program);
      gl.deleteShader(vert);
      gl.deleteShader(frag);
      return;
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW,
    );

    const aPosition = gl.getAttribLocation(program, "aPosition");
    const uTextureLoc = gl.getUniformLocation(program, "uTexture");
    const uResolutionLoc = gl.getUniformLocation(program, "uResolution");
    const uTexSizeLoc = gl.getUniformLocation(program, "uTexSize");
    const uMouseLoc = gl.getUniformLocation(program, "uMouse");
    const uTimeLoc = gl.getUniformLocation(program, "uTime");
    const uScrollLoc = gl.getUniformLocation(program, "uScroll");

    const texture = gl.createTexture();
    if (!texture) {
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vert);
      gl.deleteShader(frag);
      return;
    }

    let disposed = false;
    let textureLoaded = false;
    let texWidth = 1800;
    let texHeight = 1192;
    let width = window.innerWidth;
    let height = Math.max(1, window.innerHeight);
    let rafId = 0;
    let running = false;
    const startTime = performance.now();

    let mouseTargetX = 0;
    let mouseTargetY = 0;
    let mouseX = 0;
    let mouseY = 0;

    const updateViewportSize = () => {
      width = window.innerWidth;
      height = Math.max(1, window.innerHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const computeOpacity = (scrollY: number) => {
      const fadeStart = height * 0.65;
      const fadeEnd = height * 1.65;
      const fadeSpan = Math.max(1, fadeEnd - fadeStart);
      return scrollY <= fadeStart
        ? 1
        : Math.max(0, Math.min(1, 1 - (scrollY - fadeStart) / fadeSpan));
    };

    const drawFrame = (elapsedSec: number, scrollY: number) => {
      const opacity = computeOpacity(scrollY);
      wrapper.style.opacity = opacity.toFixed(3);
      if (opacity <= 0.01 || !textureLoaded) return opacity;

      mouseX += (mouseTargetX - mouseX) * 0.06;
      mouseY += (mouseTargetY - mouseY) * 0.06;

      const scrollP = Math.max(
        0,
        Math.min(1, scrollY / Math.max(1, height * 1.35)),
      );

      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(aPosition);
      gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(uTextureLoc, 0);
      gl.uniform2f(uResolutionLoc, width, height);
      gl.uniform2f(uTexSizeLoc, texWidth, texHeight);
      gl.uniform2f(uMouseLoc, mouseX, mouseY);
      gl.uniform1f(uTimeLoc, elapsedSec);
      gl.uniform1f(uScrollLoc, scrollP);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return opacity;
    };

    const tick = (now: number) => {
      if (disposed || document.hidden) {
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
      if (disposed) return;
      const opacity = computeOpacity(window.scrollY);
      wrapper.style.opacity = opacity.toFixed(3);
      if (!textureLoaded) return;

      if (reducedMotion) {
        drawFrame(0, window.scrollY);
        return;
      }
      if (opacity > 0.01 && !running && !document.hidden) {
        running = true;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      if (disposed) return;
      texWidth = img.naturalWidth || 1800;
      texHeight = img.naturalHeight || 1192;

      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        img,
      );

      textureLoaded = true;
      setWebglReady(true);
      drawFrame((performance.now() - startTime) / 1000, window.scrollY);
      ensureRunning();
    };
    img.src = "/mountain-peak.jpg";

    const onMouseMove = (e: MouseEvent) => {
      mouseTargetX = (e.clientX / Math.max(1, width) - 0.5) * 2;
      mouseTargetY = -(e.clientY / Math.max(1, height) - 0.5) * 2;
    };

    const onResize = () => {
      updateViewportSize();
      drawFrame((performance.now() - startTime) / 1000, window.scrollY);
      ensureRunning();
    };

    updateViewportSize();
    wrapper.style.opacity = computeOpacity(window.scrollY).toFixed(3);

    window.addEventListener("scroll", ensureRunning, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("mousemove", onMouseMove, { passive: true });
    document.addEventListener("visibilitychange", ensureRunning);

    return () => {
      disposed = true;
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", ensureRunning);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("visibilitychange", ensureRunning);
      gl.deleteTexture(texture);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vert);
      gl.deleteShader(frag);
    };
  }, []);

  return (
    <div
      ref={wrapperRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full overflow-hidden bg-[#f6f6f6]"
    >
      {/* Instant monochrome photographic fallback prior to WebGL upload or when WebGL is unavailable */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/mountain-peak.jpg"
        alt=""
        className={`h-full w-full object-cover object-[52%_38%] grayscale contrast-[0.95] brightness-[1.22] transition-opacity duration-500 ${
          webglReady ? "opacity-0" : "opacity-100"
        }`}
      />
      <div
        className={`pointer-events-none absolute inset-x-0 bottom-0 h-[48vh] bg-gradient-to-t from-white via-white/85 to-transparent transition-opacity duration-500 ${
          webglReady ? "opacity-0" : "opacity-100"
        }`}
      >
        <div className="belay-mist-drift absolute inset-x-[-20%] bottom-6 h-40 rounded-full bg-white/60 blur-3xl" />
      </div>
      <canvas
        ref={canvasRef}
        className={`absolute inset-0 h-full w-full transition-opacity duration-500 ${
          webglReady ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}
