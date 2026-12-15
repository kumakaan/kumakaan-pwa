/**
 * Public environment variables, checked when this module loads. Next.js
 * inlines NEXT_PUBLIC_* values at build time, so each one must be read
 * with its full literal name. Copy .env.example to .env.local to start.
 */

function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(
      `Missing environment variable ${name}. Copy .env.example to .env.local and set it, then restart the dev server.`,
    );
  }
  return value;
}

export const env = {
  /** Origin of the API, without the /api/v1 prefix (paths already carry it). */
  apiBaseUrl: required("NEXT_PUBLIC_API_BASE_URL", process.env.NEXT_PUBLIC_API_BASE_URL),
} as const;
