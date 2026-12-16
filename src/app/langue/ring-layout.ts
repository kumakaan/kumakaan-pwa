/**
 * A spot of the language ring. x and y (-1 to 1) are for narrow phones, where the ring is
 * stretched to the box. cx and cy (-1 to 1) are on a true circle, used from the web screen class
 * (`--kk-ring-circle` is 1 there, 0 on phones, see sizes.css).
 */
export type RingSpot = { x: number; y: number; cx: number; cy: number };

/**
 * Spots of `count` items spread evenly on a circle, the first one on top.
 * With a multiple of 4 the circle is turned by half a step, so no item sits at 3 or 9 o'clock
 * where it would touch the center. On phones each axis is stretched so the outermost items reach
 * the edges of the box (the caller keeps them inside by subtracting their own size), and the
 * horizontal axis is stretched further and clamped, so items of the same side line up at the
 * edges instead of overlapping on a narrow screen. An item alone on its side goes to the top or
 * bottom row, so the ring stays as short as possible (three items: a triangle around the microphone).
 */
export function ringSpots(count: number): RingSpot[] {
  const start = (-90 - (count % 4 === 0 ? 180 / count : 0)) * (Math.PI / 180);
  const spots = Array.from({ length: count }, (_, index) => {
    const angle = start + (2 * Math.PI * index) / count;
    return {
      cx: Math.round(Math.cos(angle) * 1e6) / 1e6,
      cy: Math.round(Math.sin(angle) * 1e6) / 1e6,
    };
  });
  const reachX = Math.max(0, ...spots.map((spot) => Math.abs(spot.cx))) || 1;
  const reachY = Math.max(0, ...spots.map((spot) => Math.abs(spot.cy))) || 1;
  const stretched = spots.map((spot) => ({
    ...spot,
    x: Math.max(-1, Math.min(1, (spot.cx / reachX) * 1.7)),
    y: spot.cy / reachY,
  }));
  const onSide = (x: number) => stretched.filter((spot) => Math.sign(spot.x) === Math.sign(x) && Math.abs(spot.x) > 0.5).length;
  return stretched.map((spot) =>
    Math.abs(spot.x) > 0.5 && spot.y !== 0 && onSide(spot.x) === 1 ? { ...spot, y: Math.sign(spot.y) } : spot,
  );
}

/**
 * How many times the vertical room between the microphone and the top (or bottom) item the
 * stretched ring needs. Items near the left and right edges hug the center horizontally, so they
 * must sit far enough above or below it: the closer to the middle row the nearest one is, the
 * taller the ring.
 */
export function ringHeightFactor(spots: RingSpot[]): number {
  const sides = spots.filter((spot) => Math.abs(spot.x) > 0.5).map((spot) => Math.abs(spot.y));
  const nearest = sides.length > 0 ? Math.max(Math.min(...sides), 0.2) : 1;
  return 1 / nearest;
}

// Offsets from the center of the box, in CSS. --kk-ring-circle picks the circle (1) or the stretched ring (0).
const circle = "var(--kk-ring-circle)";
const stretch = "(1 - var(--kk-ring-circle))";

/** Horizontal offset of a spot from the center of the box (negative to the left). */
export function ringOffsetX(spot: RingSpot): string {
  return `(${circle} * var(--kk-size-orbit) * ${spot.cx} + ${stretch} * (100% - var(--kk-size-pad)) / 2 * ${spot.x})`;
}

/** Vertical offset of a spot from the center of the box (negative upwards). */
export function ringOffsetY(spot: RingSpot): string {
  return `(${circle} * var(--kk-size-orbit) * ${spot.cy} + ${stretch} * (100% - var(--kk-size-language)) / 2 * ${spot.y})`;
}

/**
 * Height of the box. On the circle: the circle and one item. Stretched: room for one item, plus
 * the room kept clear around the microphone (its waves and a gap, see sizes.css) on each side, times the factor.
 */
export function ringHeight(spots: RingSpot[]): string {
  const stretched = `var(--kk-size-language) + (var(--kk-size-hub-reach) + var(--kk-size-language) / 2) * 2 * ${ringHeightFactor(spots)}`;
  return `calc(${circle} * (2 * var(--kk-size-orbit) + var(--kk-size-language)) + ${stretch} * (${stretched}))`;
}
