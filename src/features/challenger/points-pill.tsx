"use client";

import Link from "next/link";
import { StarIcon } from "@/components/ui/icons";
import { usePoints } from "@/features/challenger/challenger";

/** Gold pill "Mes points" with the confirmed points of the signed-in person; opens "Mes points". */
export function PointsPill() {
  const { points } = usePoints();
  const count = points?.confirmedPoints ?? 0;
  return (
    <Link
      href="/challenger"
      aria-label={`Mes points, ${count} ${count > 1 ? "points" : "point"}`}
      className="flex min-h-touch shrink-0 items-center gap-sm whitespace-nowrap rounded-pill bg-accent px-md text-label font-bold text-on-accent"
    >
      <StarIcon />
      <span className="font-semibold web:max-wide:sr-only">Mes points</span>
      {count}
    </Link>
  );
}
