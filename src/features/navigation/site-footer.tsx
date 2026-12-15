import Link from "next/link";

/** Small footer at the end of the page content (in the flow, so it never sits under the tabs). */
export function SiteFooter() {
  return (
    <footer className="flex flex-wrap items-center justify-center gap-x-md px-md pb-md pt-sm text-hint text-muted">
      <Link href="/cgu" className="flex min-h-touch items-center underline">
        Conditions d&apos;utilisation
      </Link>
      <Link href="/cgu#confidentialite" className="flex min-h-touch items-center underline">
        Confidentialité
      </Link>
    </footer>
  );
}
