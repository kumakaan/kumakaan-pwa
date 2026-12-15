/** Official Koumakaan logo (public/brand, built by scripts/generate-icons.mjs). */
type BrandLogoProps = {
  /** "full": microphone, waves and word. "wordmark": the word alone, for headers. */
  variant: "full" | "wordmark";
};

const variants = {
  full: { src: "/brand/koumakaan-logo-trim.png", size: "w-logo", width: 930, height: 450 },
  wordmark: { src: "/brand/koumakaan-wordmark.png", size: "w-wordmark", width: 906, height: 165 },
} as const;

/** The logo has its own white background: a white tile keeps it readable in dark mode. */
export function BrandLogo({ variant }: BrandLogoProps) {
  const { src, size, width, height } = variants[variant];
  return (
    <span className="inline-flex max-w-full shrink-0 rounded-control bg-white">
      {/* eslint-disable-next-line @next/next/no-img-element -- fixed brand image served from public, no resizing needed */}
      <img src={src} alt="Koumakaan" width={width} height={height} className={`${size} h-auto max-w-full`} />
    </span>
  );
}
