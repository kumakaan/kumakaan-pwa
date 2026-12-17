"use client";

import Link from "next/link";
import { StarIcon } from "@/components/ui/icons";
import { usePoints } from "@/features/challenger/challenger";

/** Pale gold pill "Mes points" with the confirmed points of the signed-in person; opens "Mes points". */
export function PointsPill() {
  const { points } = usePoints();
  const count = points?.confirmedPoints ?? 0;
  return (
    <Link
      href="/challenger"
      aria-label={`Mes points, ${count} ${count > 1 ? "points" : "point"}`}
      // Phone: caption size, like the "Gagner des points" pill, so the logo and the pill fit on 360 px.
      className="flex min-h-touch shrink-0 items-center gap-xs whitespace-nowrap rounded-pill bg-accent-soft px-md text-caption font-bold text-text web:gap-sm web:text-label"
    >
      <span className="flex shrink-0 text-accent-text">
        <StarIcon />
      </span>
      <span className="font-semibold web:max-wide:sr-only">Mes points</span>
      {count}
    </Link>
  );
}
