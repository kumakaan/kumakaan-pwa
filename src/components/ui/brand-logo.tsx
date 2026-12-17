import logo from "./brand/koumakaan-logo.webp";
import wordmark from "./brand/koumakaan-wordmark.webp";

/** Official Koumakaan logo (images built by scripts/generate-icons.mjs, imported so their address is hashed and kept for long). */
type BrandLogoProps = {
  /** "full": microphone, waves and word. "wordmark": the word alone, for headers. */
  variant: "full" | "wordmark";
};

const variants = {
  full: { image: logo, size: "w-logo" },
  wordmark: { image: wordmark, size: "w-wordmark" },
} as const;

/** The logo has its own white background: a white tile keeps it readable in dark mode. */
export function BrandLogo({ variant }: BrandLogoProps) {
  const { image, size } = variants[variant];
  return (
    <span className="inline-flex max-w-full shrink-0 rounded-control bg-white">
      {/* eslint-disable-next-line @next/next/no-img-element -- fixed brand image already at the right size, no resizing needed */}
      <img
        src={image.src}
        alt="Koumakaan"
        width={image.width}
        height={image.height}
        className={`${size} h-auto max-w-full`}
      />
    </span>
  );
}
