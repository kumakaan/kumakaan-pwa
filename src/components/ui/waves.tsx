/**
 * Four bars that move like a voice, drawn in the text color of their parent.
 * Still when the phone asks for less motion, or when `active` is false.
 * Icon high by default; `fill` makes them as high as their parent instead.
 */
export function SoundBars({ active = true, fill = false }: { active?: boolean; fill?: boolean }) {
  return (
    <span aria-hidden="true" className={`flex items-center gap-xs ${fill ? "h-full" : "h-icon"}`}>
      {[0, 1, 2, 3].map((bar) => (
        <span
          key={bar}
          className={`kk-wave-bar h-full w-xs origin-center rounded-pill bg-current ${
            active ? "motion-safe:animate-wave" : ""
          }`}
        />
      ))}
    </span>
  );
}
