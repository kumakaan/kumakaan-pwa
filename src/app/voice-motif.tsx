/** Waves on each side of a microphone, above the title of the start screen. Green and yellow of the charter. */
export function VoiceMotif() {
  return (
    <svg
      viewBox="0 0 148 60"
      fill="none"
      strokeLinecap="round"
      aria-hidden="true"
      className="h-auto w-motif max-w-full shrink-0 text-primary"
    >
      <circle cx="6" cy="30" r="3.5" className="fill-accent" />
      <line x1="20" y1="23" x2="20" y2="37" stroke="currentColor" strokeWidth="6" />
      <line x1="34" y1="14" x2="34" y2="46" className="stroke-accent" strokeWidth="6" />
      <line x1="48" y1="20" x2="48" y2="40" stroke="currentColor" strokeWidth="6" />
      <rect x="66" y="4" width="16" height="30" rx="8" fill="currentColor" />
      <path d="M60 27a14 14 0 0 0 28 0" stroke="currentColor" strokeWidth="4" />
      <path d="M74 41v10M66 53h16" stroke="currentColor" strokeWidth="4" />
      <line x1="100" y1="20" x2="100" y2="40" stroke="currentColor" strokeWidth="6" />
      <line x1="114" y1="14" x2="114" y2="46" className="stroke-accent" strokeWidth="6" />
      <line x1="128" y1="23" x2="128" y2="37" stroke="currentColor" strokeWidth="6" />
      <circle cx="142" cy="30" r="3.5" className="fill-accent" />
    </svg>
  );
}
