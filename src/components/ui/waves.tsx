/** Heights of the brand waves, from the middle outwards: red, yellow, green, yellow, red. */
const brandBars = [
  { color: "bg-wave-red", height: "h-sm" },
  { color: "bg-wave-yellow", height: "h-md" },
  { color: "bg-wave-green", height: "h-icon" },
  { color: "bg-wave-yellow", height: "h-md" },
  { color: "bg-wave-red", height: "h-sm" },
] as const;

/** Brand pattern: five rounded bars in the three colors of Guinea. Decorative. */
export function WavePattern() {
  return (
    <span aria-hidden="true" className="flex items-center gap-xs">
      {brandBars.map((bar, index) => (
        <span key={index} className={`w-xs rounded-pill ${bar.color} ${bar.height}`} />
      ))}
    </span>
  );
}


/**
 * Four bars that move like a voice, drawn in the text color of their parent.
 * Still when the phone asks for less motion.
 */
export function SoundBars() {
  return (
    <span aria-hidden="true" className="flex h-icon items-center gap-xs">
      {[0, 1, 2, 3].map((bar) => (
        <span
          key={bar}
          className="kk-wave-bar h-full w-xs origin-center rounded-pill bg-current motion-safe:animate-wave"
        />
      ))}
    </span>
  );
}

/** Heights of the large waves, same colors as the brand pattern. */
const heroBars = [
  { color: "bg-wave-red", height: "h-key" },
  { color: "bg-wave-yellow", height: "h-main" },
  { color: "bg-wave-green", height: "h-choice" },
  { color: "bg-wave-yellow", height: "h-main" },
  { color: "bg-wave-red", height: "h-key" },
] as const;

/** Large brand waves for the start screen: they breathe slowly, still when motion is reduced. */
export function HeroWaves() {
  return (
    <span aria-hidden="true" className="flex items-center gap-sm">
      {heroBars.map((bar, index) => (
        <span
          key={index}
          className={`kk-wave-bar w-sm origin-center rounded-pill ${bar.color} ${bar.height} motion-safe:animate-wave`}
        />
      ))}
    </span>
  );
}
