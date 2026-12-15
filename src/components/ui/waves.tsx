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
