"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

// Deterministic 2D hash & ridged multifractal noise for 3D terrain vertices
function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function noise2(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function ridged2D(x: number, z: number, octaves = 5): number {
  let sum = 0;
  let amp = 0.55;
  let freq = 1;
  let weight = 1;
  let px = x;
  let pz = z;

  for (let i = 0; i < octaves; i++) {
    const n = 1 - Math.abs(noise2(px * freq, pz * freq) * 2 - 1);
    const sq = n * n * weight;
    weight = Math.min(1, Math.max(0.18, sq * 1.45));
    sum += sq * amp;
    // Rotate domain slightly per octave to avoid grid alignment
    const nx = px * 0.8 - pz * 0.6;
    const nz = px * 0.6 + pz * 0.8;
    px = nx;
    pz = nz;
    freq *= 2.08;
    amp *= 0.48;
  }
  return sum;
}

function terrainHeight(x: number, z: number): number {
  // Primary asymmetric Alpine summit on the right (x ≈ 5.2, z ≈ -3.5)
  const dx = x - 5.2;
  const dz = z + 3.5;
  // Sweeping left arête ridge descending toward (-4, -1.5) and steeper right face
  const sx = dx < 0 ? dx / 8.8 : dx / 5.4;
  const sz = dz / 6.2;
  const peakEnv = Math.exp(-(sx * sx + sz * sz));

  // Diagonal arête spine running from summit down-left
  const areteDist = Math.abs(dx * 0.32 + dz * 0.94);
  const areteMask = dx < 1.2 && dx > -10.5 ? Math.exp(-(areteDist * areteDist) / 7.5) : 0;
  const areteFalloff = dx < 1.2 ? Math.max(0, 1 + dx / 12.5) : 0;

  // Secondary distant Alpine ridge across the horizon
  const distEnv = Math.exp(-Math.pow((z + 17.5) / 5.2, 2));

  // Subtle left margin framing spur
  const leftEnv = Math.exp(
    -(Math.pow((x + 13.5) / 6.5, 2) + Math.pow((z + 5.5) / 6.0, 2)),
  );

  const crag = ridged2D(x * 0.16 + 2.3, z * 0.16 - 1.4, 5);
  const fine = ridged2D(x * 0.48 - 4.1, z * 0.48 + 3.2, 3);

  const mainMassif = peakEnv * (5.5 + crag * 3.4) + areteMask * areteFalloff * (2.2 + crag * 1.2);
  const distantRange = distEnv * (2.5 + crag * 2.4);
  const leftSpur = leftEnv * (2.3 + crag * 1.7);
  const baseFloor = 0.25 + fine * 0.42;

  return baseFloor + mainMassif + distantRange + leftSpur + fine * (0.22 + peakEnv * 0.78);
}

const TERRAIN_VERT = `
varying vec3 vNormal;
varying vec3 vWorldPos;
varying float vViewDist;

void main() {
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vWorldPos = worldPosition.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vec4 mvPosition = viewMatrix * worldPosition;
  vViewDist = length(mvPosition.xyz);
  gl_Position = projectionMatrix * mvPosition;
}
`;

const TERRAIN_FRAG = `
precision highp float;

varying vec3 vNormal;
varying vec3 vWorldPos;
varying float vViewDist;

uniform float uTime;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.04 + vec2(13.1, 29.7);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 sunDir = normalize(vec3(-0.72, 0.68, 0.42));

  // High-frequency 3D world-space rocky crag micro-detail
  float micro = fbm(vWorldPos.xz * 1.15);
  float grit = fbm(vWorldPos.xz * 3.8 + vec2(micro * 1.4));

  // Perturb normal slightly for rocky strata texture
  vec3 rockN = normalize(N + vec3((micro - 0.5) * 0.28, 0.0, (grit - 0.5) * 0.28));
  float diff = clamp(dot(rockN, sunDir), 0.0, 1.0);
  float slope = 1.0 - clamp(N.y, 0.0, 1.0);

  // Granite cliffs vs bright snow ridges
  float snowMask = smoothstep(0.56, 0.22, slope + (micro - 0.5) * 0.22) * smoothstep(2.2, 6.2, vWorldPos.y);
  float rockTone = mix(0.42, 0.72, diff) - (1.0 - grit) * 0.14;
  float snowTone = mix(0.83, 0.985, diff * 0.85 + 0.15);
  float surface = mix(rockTone, snowTone, snowMask);

  // Subtle soft valley mist near lower elevation
  float baseMist = smoothstep(2.6, 0.4, vWorldPos.y);
  surface = mix(surface, 0.96, baseMist * 0.78);

  // Exponential atmospheric distance fog dissolving into pale sky
  float fogFactor = 1.0 - exp(-pow(vViewDist * 0.036, 2.0));
  vec3 fogColor = vec3(0.965);
  vec3 col = mix(vec3(clamp(surface, 0.34, 0.99)), fogColor, clamp(fogFactor, 0.0, 1.0));

  // Fine monochrome photographic film grain
  float grain = (hash21(gl_FragCoord.xy + fract(uTime * 0.3) * 31.0) - 0.5) * 0.024;
  col = clamp(col + grain, 0.0, 1.0);

  gl_FragColor = vec4(col, 1.0);
}
`;

const CLOUD_VERT = `
varying vec2 vUv;
varying float vViewDist;

void main() {
  vUv = uv;
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vec4 mvPosition = viewMatrix * worldPosition;
  vViewDist = length(mvPosition.xyz);
  gl_Position = projectionMatrix * mvPosition;
}
`;

const CLOUD_FRAG = `
precision highp float;

varying vec2 vUv;
varying float vViewDist;

uniform float uTime;
uniform float uSpeed;
uniform float uSeed;
uniform float uOpacity;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 41.3);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = rot * p * 2.02 + vec2(19.4, 7.3);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 centered = vUv - 0.5;
  // Soft radial edge fade so no plane borders ever appear
  float edgeFade = smoothstep(0.5, 0.14, max(abs(centered.x), abs(centered.y)));

  vec2 driftUv = vec2(vUv.x * 4.8 + uTime * uSpeed + uSeed, vUv.y * 3.6 + uSeed * 0.7);
  float n1 = fbm(driftUv);
  float n2 = fbm(driftUv * 1.9 - vec2(uTime * uSpeed * 0.6, 3.1));
  float billow = smoothstep(0.36, 0.78, n1 * 0.65 + n2 * 0.35);

  // Denser white mist closer to foreground bottom
  float foreBoost = mix(0.65, 1.0, smoothstep(0.15, 0.85, vUv.y));
  float distFade = exp(-pow(vViewDist * 0.025, 2.0));
  float alpha = billow * edgeFade * foreBoost * distFade * uOpacity;

  if (alpha < 0.01) discard;
  gl_FragColor = vec4(vec3(0.992), clamp(alpha, 0.0, 0.94));
}
`;

export function MountainCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf6f6f6);

    const camera = new THREE.PerspectiveCamera(
      36,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.1,
      140,
    );

    // Build 3D procedural Alpine terrain
    const terrainGeo = new THREE.PlaneGeometry(60, 46, 220, 180);
    terrainGeo.rotateX(-Math.PI / 2);
    const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const z = posAttr.getZ(i);
      posAttr.setY(i, terrainHeight(x, z));
    }
    posAttr.needsUpdate = true;
    terrainGeo.computeVertexNormals();

    const terrainMat = new THREE.ShaderMaterial({
      vertexShader: TERRAIN_VERT,
      fragmentShader: TERRAIN_FRAG,
      uniforms: {
        uTime: { value: 0 },
      },
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    scene.add(terrainMesh);

    // 5 Layered volumetric 3D drifting cloud planes wrapping the mountain base
    const cloudConfigs = [
      { y: 1.2, speed: 0.016, seed: 1.3, opacity: 0.86 },
      { y: 1.9, speed: -0.011, seed: 4.7, opacity: 0.72 },
      { y: 2.6, speed: 0.013, seed: 8.2, opacity: 0.56 },
      { y: 3.3, speed: -0.008, seed: 12.9, opacity: 0.42 },
      { y: 4.0, speed: 0.007, seed: 17.4, opacity: 0.28 },
    ];

    const cloudGeo = new THREE.PlaneGeometry(68, 34);
    cloudGeo.rotateX(-Math.PI / 2);
    const cloudMaterials: THREE.ShaderMaterial[] = [];

    for (const cfg of cloudConfigs) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: CLOUD_VERT,
        fragmentShader: CLOUD_FRAG,
        uniforms: {
          uTime: { value: 0 },
          uSpeed: { value: cfg.speed },
          uSeed: { value: cfg.seed },
          uOpacity: { value: cfg.opacity },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      cloudMaterials.push(mat);
      const plane = new THREE.Mesh(cloudGeo, mat);
      plane.position.set(0, cfg.y, 1.5);
      scene.add(plane);
    }

    let width = window.innerWidth;
    let height = Math.max(1, window.innerHeight);
    let rafId = 0;
    let running = false;
    const startTime = performance.now();

    let mouseTargetX = 0;
    let mouseTargetY = 0;
    let mouseX = 0;
    let mouseY = 0;

    const camPos = new THREE.Vector3();
    const lookTarget = new THREE.Vector3();

    const updateSize = () => {
      width = window.innerWidth;
      height = Math.max(1, window.innerHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };

    const renderScene = (elapsedSec: number, scrollY: number) => {
      const fadeStart = height * 0.65;
      const fadeEnd = height * 1.65;
      const fadeSpan = Math.max(1, fadeEnd - fadeStart);
      const opacity =
        scrollY <= fadeStart
          ? 1
          : Math.max(0, Math.min(1, 1 - (scrollY - fadeStart) / fadeSpan));

      canvas.style.opacity = opacity.toFixed(3);
      if (opacity <= 0.01) return opacity;

      mouseX += (mouseTargetX - mouseX) * 0.06;
      mouseY += (mouseTargetY - mouseY) * 0.06;

      const scrollP = Math.max(0, Math.min(1, scrollY / Math.max(1, height * 1.35)));
      const isDesktop = width >= 768;

      if (isDesktop) {
        camPos.set(
          -2.4 + scrollP * 2.0 + mouseX * 0.7,
          4.3 + scrollP * 1.9 + mouseY * 0.35,
          21.5 - scrollP * 8.0,
        );
        lookTarget.set(
          2.4 - scrollP * 0.6 + mouseX * 0.25,
          3.7 + scrollP * 0.7 + mouseY * 0.15,
          -2.5 - scrollP * 1.5,
        );
      } else {
        camPos.set(
          1.2 + scrollP * 0.6 + mouseX * 0.35,
          4.6 + scrollP * 1.6 + mouseY * 0.2,
          25.0 - scrollP * 7.0,
        );
        lookTarget.set(
          3.5 - scrollP * 0.3,
          3.6 + scrollP * 0.6,
          -2.5 - scrollP * 1.5,
        );
      }

      camera.position.copy(camPos);
      camera.lookAt(lookTarget);

      terrainMat.uniforms.uTime.value = elapsedSec;
      for (const mat of cloudMaterials) {
        mat.uniforms.uTime.value = elapsedSec;
      }

      renderer.render(scene, camera);
      return opacity;
    };

    const tick = (now: number) => {
      if (document.hidden) {
        running = false;
        rafId = 0;
        return;
      }
      const elapsedSec = (now - startTime) / 1000;
      const opacity = renderScene(elapsedSec, window.scrollY);
      if (opacity > 0.01 && !reducedMotion) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        running = false;
        rafId = 0;
      }
    };

    const ensureRunning = () => {
      const fadeStart = height * 0.65;
      const fadeEnd = height * 1.65;
      const fadeSpan = Math.max(1, fadeEnd - fadeStart);
      const opacity =
        window.scrollY <= fadeStart
          ? 1
          : Math.max(0, Math.min(1, 1 - (window.scrollY - fadeStart) / fadeSpan));

      if (reducedMotion) {
        renderScene(0, window.scrollY);
        return;
      }
      if (opacity > 0.01 && !running && !document.hidden) {
        running = true;
        rafId = window.requestAnimationFrame(tick);
      } else if (opacity <= 0.01) {
        canvas.style.opacity = "0";
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      mouseTargetX = (e.clientX / Math.max(1, width) - 0.5) * 2;
      mouseTargetY = -(e.clientY / Math.max(1, height) - 0.5) * 2;
    };

    const onResize = () => {
      updateSize();
      renderScene((performance.now() - startTime) / 1000, window.scrollY);
      ensureRunning();
    };

    updateSize();
    renderScene(0, window.scrollY);
    ensureRunning();

    window.addEventListener("scroll", ensureRunning, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("mousemove", onMouseMove, { passive: true });
    document.addEventListener("visibilitychange", ensureRunning);

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", ensureRunning);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("visibilitychange", ensureRunning);
      terrainGeo.dispose();
      terrainMat.dispose();
      cloudGeo.dispose();
      for (const mat of cloudMaterials) {
        mat.dispose();
      }
      renderer.dispose();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full bg-[#f6f6f6]"
    />
  );
}
