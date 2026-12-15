"use client";

import Link from "next/link";
import { StarIcon } from "@/components/ui/icons";
import { usePoints } from "@/features/challenger/challenger";

/** Gold pill with the confirmed points of the person; opens "Mon espace". */
export function PointsPill() {
  const { points } = usePoints();
  const count = points?.confirmedPoints ?? 0;
  return (
    <Link
      href="/challenger"
      aria-label={`Mon espace, ${count} ${count > 1 ? "points" : "point"}`}
      className="flex min-h-touch shrink-0 items-center gap-sm whitespace-nowrap rounded-pill bg-accent px-md text-label font-bold text-on-accent"
    >
      <StarIcon />
      {count}
    </Link>
  );
}
