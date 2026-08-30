// Spatial layout generator for the pond scene.
// Positions are percentages of the scene box, so the layout stays
// responsive on any screen size.
//
// Movement rule: the frog ALWAYS jumps forward (upwards on screen).
// The frog therefore keeps a fixed "home" spot near the bottom and the
// pond scrolls downwards after every successful jump.

export interface ScenePoint {
  x: number;
  y: number;
}

/** Frog home spot (bottom center) — the frog always jumps up from here. */
export const FROG_START: ScenePoint = { x: 50, y: 74 };

/** Shore point at the very top — reached after the final question. */
export const SHORE_POINT: ScenePoint = { x: 50, y: 11 };

/** Horizontal lanes used for pads, per amount of answers. */
const LANES: Record<number, number[]> = {
  1: [50],
  2: [30, 70],
  3: [18, 50, 82],
  4: [14, 38, 62, 86],
};

/**
 * Generates pad positions strictly IN FRONT of the frog (above it),
 * spread across horizontal lanes with a light vertical jitter.
 */
export function generateForwardPads(count: number): ScenePoint[] {
  const n = Math.max(1, Math.min(4, count));
  const lanes = LANES[n] ?? LANES[3];
  return lanes.slice(0, n).map((x, i) => ({
    x,
    // higher pads in the middle-ish, jittered so rows never look static
    y: 26 + (i % 2 === 0 ? 0 : 6) + Math.random() * 6,
  }));
}
