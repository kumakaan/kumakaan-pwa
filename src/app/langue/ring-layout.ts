/** A spot of the language ring, on a circle of radius 1 around the microphone. */
export type RingSpot = { x: number; y: number };

/**
 * Spots of `count` items spread evenly on a circle, the first one on top.
 * With a multiple of 4 the circle is turned by half a step, so no item sits at 3 or 9 o'clock
 * where it would touch the center.
 */
export function ringSpots(count: number): RingSpot[] {
  const start = (-90 - (count % 4 === 0 ? 180 / count : 0)) * (Math.PI / 180);
  return Array.from({ length: count }, (_, index) => {
    const angle = start + (2 * Math.PI * index) / count;
    return {
      x: Math.round(Math.cos(angle) * 1e6) / 1e6,
      y: Math.round(Math.sin(angle) * 1e6) / 1e6,
    };
  });
}

/** Offset from the center of the ring, in CSS, of one coordinate of a spot (negative to the left and upwards). */
export function ringOffset(coordinate: number): string {
  return `(var(--kk-size-orbit) * ${coordinate})`;
}
