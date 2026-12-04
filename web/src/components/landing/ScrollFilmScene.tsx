import { useId } from "react";

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function quadBezier(p0: number, p1: number, p2: number, t: number): number {
  const u = 1 - t;
  return u * u * p0 + 2 * u * t * p1 + t * t * p2;
}

function getZoneColor(hf: number): string {
  if (hf < 1.0) return "#f43f5e";
  if (hf < 1.2) return "#fbbf24";
  return "#34d399";
}

const SNOWTRACE_TX_URL =
  "https://testnet.snowtrace.io/tx/0x0e79bb39ec4e29cd00bff2f90cf0358ee161538e381dcdbd452518b7ae757af2";

const COLLATERAL_X = 64;
const DEBT_X = 196;
const GLYPH_X = 544;
const GLYPH_Y = 328;
const TOWER_W = 92;
const BLOCK_H = 18;
const BLOCK_GAP = 4;
const BLOCK_PITCH = BLOCK_H + BLOCK_GAP;
const BASE_Y = 404;

const TRACK_X0 = 36;
const TRACK_X1 = 604;
const TRACK_W = TRACK_X1 - TRACK_X0;
const TRACK_Y = 106;
const HF_MIN = 0.9;
const HF_MAX = 1.6;

function hfToTrackX(hf: number): number {
  const ratio = clamp((hf - HF_MIN) / (HF_MAX - HF_MIN), 0, 1);
  return TRACK_X0 + ratio * TRACK_W;
}

export function Scene({ p }: { p: number }) {
  const uid = useId().replace(/:/g, "");
  const progress = clamp(p, 0, 1);

  // Continuous timeline keyframes
  const dropToAmber = smoothstep(0.19, 0.36, progress);
  const dropToLiq = smoothstep(0.39, 0.46, progress);
  const cutMove = smoothstep(0.47, 0.55, progress);
  const liqDebtShrink = smoothstep(0.47, 0.55, progress);
  const rewindToAmber = smoothstep(0.58, 0.65, progress);
  const keeperArrive = smoothstep(0.64, 0.69, progress);
  const usdcFly = smoothstep(0.66, 0.76, progress);
  const debtShrink = smoothstep(0.68, 0.78, progress);
  const sliceTransfer = smoothstep(0.70, 0.80, progress);
  const rescueToSafe = smoothstep(0.69, 0.80, progress);
  const receiptIn = smoothstep(0.83, 0.91, progress);

  const hf =
    1.45 -
    0.35 * dropToAmber -
    0.12 * dropToLiq +
    0.12 * rewindToAmber +
    0.35 * rescueToSafe;

  const zoneColor = getZoneColor(hf);
  const markerX = hfToTrackX(hf);
  const liqX = hfToTrackX(1.0);
  const triggerX = hfToTrackX(1.2);

  // Scene dims slightly behind the receipt card in Beat 5
  const sceneOpacity = 1 - 0.7 * receiptIn;

  // Beat 2-3 AVAX price drop tag + falling sparkline
  const avaxTagAlpha =
    smoothstep(0.18, 0.22, progress) * (1 - smoothstep(0.57, 0.62, progress));
  const tickerProgress = clamp((progress - 0.19) / 0.28, 0, 1);
  const tickerLineLen = 68;
  const tickerOffset = tickerLineLen * (1 - tickerProgress);
  const tickerTipX = lerp(0, 56, tickerProgress);
  const tickerTipY = lerp(2, 16, tickerProgress * tickerProgress * 0.4 + tickerProgress * 0.6);

  // Beat 3 WITHOUT RESCUEBID tag + liquidator + cut chunk
  const withoutTagAlpha =
    smoothstep(0.38, 0.42, progress) * (1 - smoothstep(0.60, 0.64, progress));
  const cutActive = clamp(cutMove * (1 - rewindToAmber), 0, 1);
  const liqDebtActive = clamp(liqDebtShrink * (1 - rewindToAmber), 0, 1);
  const liquidatorAlpha =
    smoothstep(0.42, 0.47, progress) * (1 - rewindToAmber);
  const liquidatorX = lerp(594, GLYPH_X, smoothstep(0.42, 0.48, progress));

  // Beat 4 WITH RESCUEBID tag + keeper
  const withTagAlpha = smoothstep(0.62, 0.66, progress);
  const keeperAlpha = keeperArrive;
  const keeperX = lerp(594, GLYPH_X, keeperArrive);

  // Collateral block scales (10 blocks, indices 0..9 from bottom)
  // Blocks 9, 8 shrink/fade during Beat 2; block 7 partially shrinks in Beat 2 and fades out in Beat 3, then restores partially on rewind
  const b9Vis = 1 - smoothstep(0.0, 0.4, dropToAmber);
  const b8Vis = 1 - smoothstep(0.3, 0.72, dropToAmber);
  const b7Drop2 = 1 - 0.55 * smoothstep(0.62, 1.0, dropToAmber);
  const b7Drop3 = b7Drop2 * (1 - dropToLiq) + 0.45 * rewindToAmber;
  // During Beat 4, block 7 becomes the thin slice source then disappears as slice transfers
  const b7Vis = clamp(b7Drop3 * (1 - smoothstep(0.69, 0.73, progress)), 0, 1);

  // Cut chunk (blocks 4, 5, 6): lifts off TOP of WAVAX tower (y=254) and slides to liquidator (x=402, y=296)
  const cutDx = lerp(0, 338, cutActive);
  const cutDy = quadBezier(0, -108, 42, cutActive);
  const cutRot = 3 * Math.sin(cutActive * Math.PI);

  // Debt blocks (6 blocks, indices 0..5): top 2 blocks repaid in Beat 3 (rewind restores) and in Beat 4
  const totalDebtShrink = clamp(liqDebtActive + debtShrink, 0, 1);
  const d5Vis = 1 - smoothstep(0.0, 0.55, totalDebtShrink);
  const d4Vis = 1 - smoothstep(0.35, 1.0, totalDebtShrink);

  // Thin collateral slice in Beat 4: lifts off TOP of WAVAX tower (y=242) and slides to keeper (x=412, y=286)
  const sliceVisible = smoothstep(0.69, 0.71, progress);
  const sliceX = quadBezier(COLLATERAL_X, 270, 412, sliceTransfer);
  const sliceY = quadBezier(242, 168, 286, sliceTransfer);

  // Cut line across collateral tower during Beat 3
  const slashLineAlpha =
    smoothstep(0.45, 0.49, progress) * (1 - smoothstep(0.57, 0.61, progress));

  return (
    <svg
      viewBox="0 0 640 480"
      preserveAspectRatio="xMidYMid meet"
      className="block h-auto max-h-[55dvh] w-full select-none md:max-h-[72dvh]"
      role="img"
      aria-label="RescueBid health factor rescue simulation"
    >
      <defs>
        <linearGradient id={`${uid}-bg`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0d1118" />
          <stop offset="100%" stopColor="#080a0f" />
        </linearGradient>
        <pattern
          id={`${uid}-grid`}
          width="32"
          height="32"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 32 0 L 0 0 0 32"
            fill="none"
            stroke="#18181b"
            strokeWidth="1"
          />
        </pattern>
        <filter id={`${uid}-glow`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Outer panel */}
      <rect
        x="1"
        y="1"
        width="638"
        height="478"
        rx="20"
        fill={`url(#${uid}-bg)`}
        stroke="#27272a"
        strokeWidth="1"
      />
      <rect
        x="2"
        y="2"
        width="636"
        height="476"
        rx="19"
        fill={`url(#${uid}-grid)`}
        opacity="0.55"
      />

      {/* Main animated stage group (dims in Beat 5 under receipt) */}
      <g opacity={sceneOpacity}>
        {/* Health Factor Readout */}
        <text
          x={TRACK_X0}
          y="38"
          fill="#a1a1aa"
          fontSize="10.5"
          fontFamily="var(--font-geist-mono), monospace"
          letterSpacing="0.1em"
        >
          HEALTH FACTOR
        </text>
        <text
          x={TRACK_X0}
          y="74"
          fill={zoneColor}
          fontSize="34"
          fontWeight="600"
          fontFamily="var(--font-geist-mono), monospace"
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          HF {hf.toFixed(2)}
        </text>

        {/* Contextual top-right tags */}
        {/* AVAX falling price ticker */}
        {avaxTagAlpha > 0.01 && (
          <g opacity={avaxTagAlpha} transform="translate(432, 34)">
            <rect
              x="0"
              y="0"
              width="172"
              height="40"
              rx="10"
              fill="#18181b"
              stroke={hf < 1.0 ? "#f43f5e" : "#fbbf24"}
              strokeOpacity="0.45"
              strokeWidth="1"
            />
            <text
              x="14"
              y="24"
              fill={hf < 1.0 ? "#fda4af" : "#fcd34d"}
              fontSize="12"
              fontWeight="600"
              fontFamily="var(--font-geist-mono), monospace"
            >
              AVAX ↓
            </text>
            <g transform="translate(96, 11)">
              <path
                d="M 0 2 L 14 5 L 26 4 L 38 11 L 47 10 L 56 16"
                fill="none"
                stroke="#3f3f46"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <path
                d="M 0 2 L 14 5 L 26 4 L 38 11 L 47 10 L 56 16"
                fill="none"
                stroke={hf < 1.0 ? "#f43f5e" : "#fbbf24"}
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray={tickerLineLen}
                strokeDashoffset={tickerOffset}
              />
              <circle
                cx={tickerTipX}
                cy={tickerTipY}
                r="3"
                fill={hf < 1.0 ? "#f43f5e" : "#fbbf24"}
              />
            </g>
          </g>
        )}

        {/* WITHOUT RESCUEBID tag */}
        {withoutTagAlpha > 0.01 && (
          <g opacity={withoutTagAlpha} transform="translate(242, 42)">
            <rect
              x="0"
              y="0"
              width="164"
              height="30"
              rx="999"
              fill="#4c0519"
              fillOpacity="0.65"
              stroke="#f43f5e"
              strokeOpacity="0.55"
              strokeWidth="1"
            />
            <circle cx="16" cy="15" r="3.5" fill="#f43f5e" />
            <text
              x="28"
              y="19"
              fill="#fda4af"
              fontSize="10.5"
              fontWeight="600"
              fontFamily="var(--font-geist-mono), monospace"
              letterSpacing="0.06em"
            >
              WITHOUT RESCUEBID
            </text>
          </g>
        )}

        {/* WITH RESCUEBID tag */}
        {withTagAlpha > 0.01 && (
          <g opacity={withTagAlpha} transform="translate(442, 40)">
            <rect
              x="0"
              y="0"
              width="162"
              height="32"
              rx="999"
              fill="#064e3b"
              fillOpacity="0.45"
              stroke="#34d399"
              strokeOpacity="0.55"
              strokeWidth="1"
            />
            <circle cx="16" cy="16" r="3.5" fill="#34d399" />
            <text
              x="28"
              y="20"
              fill="#6ee7b7"
              fontSize="11"
              fontWeight="600"
              fontFamily="var(--font-geist-mono), monospace"
              letterSpacing="0.06em"
            >
              WITH RESCUEBID
            </text>
          </g>
        )}

        {/* Health Factor Track (0.90 -> 1.60) */}
        <g>
          {/* Rose < 1.00 */}
          <rect
            x={TRACK_X0}
            y={TRACK_Y}
            width={liqX - TRACK_X0}
            height="10"
            rx="5"
            fill="#f43f5e"
            fillOpacity="0.78"
          />
          <rect
            x={liqX - 4}
            y={TRACK_Y}
            width="4"
            height="10"
            fill="#f43f5e"
            fillOpacity="0.78"
          />
          {/* Amber 1.00 -> 1.20 */}
          <rect
            x={liqX + 2}
            y={TRACK_Y}
            width={triggerX - liqX - 4}
            height="10"
            fill="#fbbf24"
            fillOpacity="0.82"
          />
          {/* Emerald > 1.20 */}
          <rect
            x={triggerX + 2}
            y={TRACK_Y}
            width={TRACK_X1 - triggerX - 2}
            height="10"
            rx="5"
            fill="#34d399"
            fillOpacity="0.78"
          />
          <rect
            x={triggerX + 2}
            y={TRACK_Y}
            width="6"
            height="10"
            fill="#34d399"
            fillOpacity="0.78"
          />

          {/* Threshold ticks */}
          <line
            x1={liqX}
            y1={TRACK_Y - 5}
            x2={liqX}
            y2={TRACK_Y + 18}
            stroke="#f43f5e"
            strokeOpacity="0.7"
            strokeWidth="1.5"
          />
          <line
            x1={triggerX}
            y1={TRACK_Y - 5}
            x2={triggerX}
            y2={TRACK_Y + 18}
            stroke="#fbbf24"
            strokeOpacity="0.7"
            strokeWidth="1.5"
          />

          {/* Track endpoint & zone labels */}
          <text
            x={TRACK_X0}
            y={TRACK_Y + 32}
            fill="#71717a"
            fontSize="10"
            fontFamily="var(--font-geist-mono), monospace"
          >
            0.90
          </text>
          <text
            x={liqX}
            y={TRACK_Y + 32}
            textAnchor="middle"
            fill="#fda4af"
            fontSize="10"
            fontFamily="var(--font-geist-mono), monospace"
          >
            1.00 LIQUIDATION
          </text>
          <text
            x={triggerX}
            y={TRACK_Y + 32}
            textAnchor="middle"
            fill="#fcd34d"
            fontSize="10"
            fontFamily="var(--font-geist-mono), monospace"
          >
            1.20 YOUR TRIGGER
          </text>
          <text
            x={TRACK_X1}
            y={TRACK_Y + 32}
            textAnchor="end"
            fill="#71717a"
            fontSize="10"
            fontFamily="var(--font-geist-mono), monospace"
          >
            1.60
          </text>

          {/* Animated Needle / Marker */}
          <g transform={`translate(${markerX}, ${TRACK_Y + 5})`}>
            <line
              x1="0"
              y1="-15"
              x2="0"
              y2="13"
              stroke={zoneColor}
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle
              cx="0"
              cy="0"
              r="11"
              fill={zoneColor}
              fillOpacity="0.2"
            />
            <circle
              cx="0"
              cy="0"
              r="6.5"
              fill="#07090d"
              stroke={zoneColor}
              strokeWidth="3"
              filter={`url(#${uid}-glow)`}
            />
          </g>
        </g>

        {/* Ground Baseline */}
        <line
          x1="40"
          y1={BASE_Y + 4}
          x2="600"
          y2={BASE_Y + 4}
          stroke="#27272a"
          strokeWidth="1.5"
        />

        {/* COLLATERAL TOWER (WAVAX, 10 blocks) */}
        <g>
          {/* Ghost outline of original 10-block height */}
          <rect
            x={COLLATERAL_X - 4}
            y={BASE_Y - 10 * BLOCK_PITCH}
            width={TOWER_W + 8}
            height={10 * BLOCK_PITCH + 2}
            rx="8"
            fill="none"
            stroke="#27272a"
            strokeDasharray="3 4"
            strokeWidth="1"
            opacity="0.7"
          />

          {/* Bottom 4 blocks (always present: 0, 1, 2, 3) */}
          {[0, 1, 2, 3].map((idx) => {
            const y = BASE_Y - (idx + 1) * BLOCK_H - idx * BLOCK_GAP;
            return (
              <rect
                key={`c-base-${idx}`}
                x={COLLATERAL_X}
                y={y}
                width={TOWER_W}
                height={BLOCK_H}
                rx="5"
                fill="#064e3b"
                fillOpacity="0.75"
                stroke="#34d399"
                strokeOpacity="0.65"
                strokeWidth="1"
              />
            );
          })}

          {/* Middle-upper 3 blocks (4, 5, 6) — cut as one chunk in Beat 3 */}
          <g
            transform={`translate(${cutDx}, ${cutDy}) rotate(${cutRot} ${
              COLLATERAL_X + TOWER_W / 2
            } ${BASE_Y - 5 * BLOCK_PITCH})`}
          >
            {[4, 5, 6].map((idx) => {
              const y = BASE_Y - (idx + 1) * BLOCK_H - idx * BLOCK_GAP;
              const isCut = cutActive > 0.05;
              return (
                <rect
                  key={`c-mid-${idx}`}
                  x={COLLATERAL_X}
                  y={y}
                  width={TOWER_W}
                  height={BLOCK_H}
                  rx="5"
                  fill={isCut ? "#4c0519" : "#064e3b"}
                  fillOpacity={isCut ? 0.85 : 0.75}
                  stroke={isCut ? "#f43f5e" : "#34d399"}
                  strokeOpacity={isCut ? 0.9 : 0.65}
                  strokeWidth="1"
                />
              );
            })}
          </g>

          {/* +5% penalty label beside/above cut chunk (unrotated, always unclipped) */}
          {cutActive > 0.15 && (
            <g
              opacity={smoothstep(0.18, 0.6, cutActive)}
              transform={`translate(${COLLATERAL_X + TOWER_W / 2 + cutDx}, ${
                BASE_Y - 7 * BLOCK_H - 6 * BLOCK_GAP + cutDy - 22
              })`}
            >
              <rect
                x="-57"
                y="-11"
                width="114"
                height="22"
                rx="6"
                fill="#07090d"
                stroke="#f43f5e"
                strokeOpacity="0.65"
                strokeWidth="1"
              />
              <text
                x="0"
                y="4"
                textAnchor="middle"
                fill="#fda4af"
                fontSize="11.5"
                fontWeight="600"
                fontFamily="var(--font-geist-mono), monospace"
              >
                +5% penalty
              </text>
            </g>
          )}

          {/* Dashed cut indicator across collateral tower */}
          {slashLineAlpha > 0.01 && (
            <line
              x1={COLLATERAL_X - 10}
              y1={BASE_Y - 4 * BLOCK_PITCH + 2}
              x2={COLLATERAL_X + TOWER_W + 10}
              y2={BASE_Y - 4 * BLOCK_PITCH + 2}
              stroke="#f43f5e"
              strokeWidth="2"
              strokeDasharray="4 4"
              opacity={slashLineAlpha}
            />
          )}

          {/* Top 3 shrinking/fading blocks (7, 8, 9) */}
          {[
            { idx: 7, vis: b7Vis },
            { idx: 8, vis: b8Vis },
            { idx: 9, vis: b9Vis },
          ].map(({ idx, vis }) => {
            if (vis <= 0.01) return null;
            const fullY = BASE_Y - (idx + 1) * BLOCK_H - idx * BLOCK_GAP;
            const h = BLOCK_H * vis;
            const y = fullY + (BLOCK_H - h);
            return (
              <rect
                key={`c-top-${idx}`}
                x={COLLATERAL_X}
                y={y}
                width={TOWER_W}
                height={h}
                rx={Math.min(5, h / 2)}
                fill="#064e3b"
                fillOpacity={0.75 * vis}
                stroke="#34d399"
                strokeOpacity={0.65 * vis}
                strokeWidth="1"
              />
            );
          })}

          <text
            x={COLLATERAL_X + TOWER_W / 2}
            y={430}
            textAnchor="middle"
            fill="#e4e4e7"
            fontSize="12"
            fontWeight="600"
            fontFamily="var(--font-geist-mono), monospace"
            letterSpacing="0.06em"
          >
            WAVAX
          </text>
        </g>

        {/* DEBT TOWER (USDC, 6 blocks) */}
        <g>
          {/* Ghost outline of initial 6-block debt */}
          <rect
            x={DEBT_X - 4}
            y={BASE_Y - 6 * BLOCK_PITCH}
            width={TOWER_W + 8}
            height={6 * BLOCK_PITCH + 2}
            rx="8"
            fill="none"
            stroke="#27272a"
            strokeDasharray="3 4"
            strokeWidth="1"
            opacity="0.6"
          />

          {[0, 1, 2, 3, 4, 5].map((idx) => {
            const vis = idx === 5 ? d5Vis : idx === 4 ? d4Vis : 1;
            if (vis <= 0.01) return null;
            const fullY = BASE_Y - (idx + 1) * BLOCK_H - idx * BLOCK_GAP;
            const h = BLOCK_H * vis;
            const y = fullY + (BLOCK_H - h);
            return (
              <rect
                key={`d-${idx}`}
                x={DEBT_X}
                y={y}
                width={TOWER_W}
                height={h}
                rx={Math.min(5, h / 2)}
                fill="#1e293b"
                fillOpacity={0.9 * vis}
                stroke="#64748b"
                strokeOpacity={0.75 * vis}
                strokeWidth="1"
              />
            );
          })}

          <text
            x={DEBT_X + TOWER_W / 2}
            y={430}
            textAnchor="middle"
            fill="#e4e4e7"
            fontSize="12"
            fontWeight="600"
            fontFamily="var(--font-geist-mono), monospace"
            letterSpacing="0.06em"
          >
            USDC
          </text>
        </g>

        {/* BEAT 3: LIQUIDATOR GLYPH */}
        {liquidatorAlpha > 0.01 && (
          <g
            opacity={liquidatorAlpha}
            transform={`translate(${liquidatorX}, ${GLYPH_Y})`}
          >
            <circle
              cx="0"
              cy="0"
              r="32"
              fill="#4c0519"
              fillOpacity="0.45"
              stroke="#f43f5e"
              strokeOpacity="0.7"
              strokeWidth="1.5"
            />
            {/* Sharp angular liquidator blade/bolt glyph */}
            <path
              d="M -10 -14 L 12 -14 L 2 -2 L 13 -2 L -8 16 L -2 2 L -12 2 Z"
              fill="#f43f5e"
            />
            <text
              x="0"
              y="50"
              textAnchor="middle"
              fill="#fda4af"
              fontSize="9.5"
              fontWeight="600"
              fontFamily="var(--font-geist-mono), monospace"
              letterSpacing="0.08em"
            >
              LIQUIDATOR
            </text>
          </g>
        )}

        {/* BEAT 4: KEEPER GLYPH */}
        {keeperAlpha > 0.01 && (
          <g
            opacity={keeperAlpha}
            transform={`translate(${keeperX}, ${GLYPH_Y})`}
          >
            <circle
              cx="0"
              cy="0"
              r="32"
              fill="#064e3b"
              fillOpacity="0.35"
              stroke="#34d399"
              strokeOpacity="0.7"
              strokeWidth="1.5"
            />
            <circle
              cx="0"
              cy="0"
              r="39"
              fill="none"
              stroke="#34d399"
              strokeOpacity="0.22"
              strokeDasharray="3 4"
              strokeWidth="1"
            />
            {/* Shield + checkmark keeper glyph */}
            <path
              d="M 0 -15 L 13 -9 L 13 1 C 13 9.5 7 15 0 18 C -7 15 -13 9.5 -13 1 L -13 -9 Z"
              fill="#065f46"
              stroke="#34d399"
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <path
              d="M -5 1 L -1 5 L 6 -3"
              fill="none"
              stroke="#ecfdf5"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <text
              x="0"
              y="54"
              textAnchor="middle"
              fill="#6ee7b7"
              fontSize="9.5"
              fontWeight="600"
              fontFamily="var(--font-geist-mono), monospace"
              letterSpacing="0.08em"
            >
              KEEPER
            </text>
          </g>
        )}

        {/* BEAT 4: FLYING USDC TOKENS (Keeper -> Debt tower, lower arc) */}
        {[0, 0.16, 0.32].map((delay, i) => {
          const localT = clamp((usdcFly - delay) / 0.68, 0, 1);
          if (localT <= 0.01 || localT >= 0.99) return null;
          const fade =
            smoothstep(0, 0.18, localT) * (1 - smoothstep(0.82, 1, localT));
          const x = quadBezier(
            keeperX - 34,
            390,
            DEBT_X + TOWER_W / 2,
            localT,
          );
          const y = quadBezier(336, 368 + i * 8, 332, localT);
          return (
            <g
              key={`usdc-fly-${i}`}
              opacity={fade}
              transform={`translate(${x}, ${y})`}
            >
              <circle
                cx="0"
                cy="0"
                r="14"
                fill="#0f172a"
                stroke="#38bdf8"
                strokeWidth="1.5"
              />
              <text
                x="0"
                y="3.5"
                textAnchor="middle"
                fill="#bae6fd"
                fontSize="8.5"
                fontWeight="700"
                fontFamily="var(--font-geist-mono), monospace"
              >
                USDC
              </text>
            </g>
          );
        })}

        {/* BEAT 4: THIN COLLATERAL SLICE + "+1.23% reward" */}
        {sliceVisible > 0.01 && (
          <g opacity={sliceVisible}>
            <g transform={`translate(${sliceX}, ${sliceY})`}>
              <rect
                x="0"
                y="0"
                width={TOWER_W}
                height="10"
                rx="4"
                fill="#10b981"
                fillOpacity="0.85"
                stroke="#6ee7b7"
                strokeWidth="1"
              />
            </g>
            {sliceTransfer > 0.15 && (
              <g
                opacity={smoothstep(0.18, 0.6, sliceTransfer)}
                transform={`translate(${sliceX + TOWER_W / 2}, ${sliceY - 22})`}
              >
                <rect
                  x="-58"
                  y="-11"
                  width="116"
                  height="22"
                  rx="6"
                  fill="#07090d"
                  stroke="#34d399"
                  strokeOpacity="0.65"
                  strokeWidth="1"
                />
                <text
                  x="0"
                  y="4"
                  textAnchor="middle"
                  fill="#6ee7b7"
                  fontSize="11.5"
                  fontWeight="600"
                  fontFamily="var(--font-geist-mono), monospace"
                >
                  +1.23% reward
                </text>
              </g>
            )}
          </g>
        )}
      </g>

      {/* BEAT 5: RECEIPT CARD OVER THE SCENE */}
      {receiptIn > 0.01 && (
        <g
          opacity={receiptIn}
          transform={`translate(120, ${132 + (1 - receiptIn) * 12})`}
        >
          <rect
            x="0"
            y="0"
            width="400"
            height="236"
            rx="16"
            fill="#0b0f17"
            stroke="#27272a"
            strokeWidth="1"
          />
          <rect
            x="24"
            y="0"
            width="352"
            height="2"
            rx="1"
            fill="#34d399"
            fillOpacity="0.8"
          />

          <circle cx="34" cy="34" r="4" fill="#34d399" />
          <text
            x="48"
            y="38"
            fill="#34d399"
            fontSize="11"
            fontWeight="600"
            fontFamily="var(--font-geist-mono), monospace"
            letterSpacing="0.08em"
          >
            RESCUE · AVALANCHE FUJI
          </text>

          <line
            x1="28"
            y1="56"
            x2="372"
            y2="56"
            stroke="#27272a"
            strokeWidth="1"
          />

          <text
            x="28"
            y="90"
            fill="#f4f4f5"
            fontSize="16"
            fontWeight="500"
            fontFamily="var(--font-geist-mono), monospace"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            repaid 0.737621 USDC
          </text>
          <text
            x="28"
            y="122"
            fill="#6ee7b7"
            fontSize="16"
            fontWeight="500"
            fontFamily="var(--font-geist-mono), monospace"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            reward 1.23%
          </text>
          <text
            x="28"
            y="154"
            fontSize="16"
            fontWeight="500"
            fontFamily="var(--font-geist-mono), monospace"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            <tspan fill="#a1a1aa">HF </tspan>
            <tspan fill="#fbbf24">1.1026</tspan>
            <tspan fill="#71717a"> → </tspan>
            <tspan fill="#34d399">1.4474</tspan>
          </text>

          <line
            x1="28"
            y1="178"
            x2="372"
            y2="178"
            stroke="#27272a"
            strokeWidth="1"
          />

          <a
            href={SNOWTRACE_TX_URL}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              pointerEvents: receiptIn > 0.25 ? "auto" : "none",
            }}
          >
            <rect
              x="24"
              y="190"
              width="200"
              height="32"
              rx="8"
              fill="#34d399"
              fillOpacity="0.08"
            />
            <text
              x="34"
              y="211"
              fill="#6ee7b7"
              fontSize="13"
              fontWeight="600"
              fontFamily="var(--font-geist-mono), monospace"
              textDecoration="underline"
            >
              View on Snowtrace ↗
            </text>
          </a>
        </g>
      )}
    </svg>
  );
}
