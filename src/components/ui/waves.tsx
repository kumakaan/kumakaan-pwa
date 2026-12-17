/**
 * Four bars that move like a voice, drawn in the text color of their parent.
 * Still when the phone asks for less motion, or when `active` is false.
 */
export function SoundBars({ active = true }: { active?: boolean }) {
  return (
    <span aria-hidden="true" className="flex h-icon items-center gap-xs">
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
