import { StarIcon } from "@/components/ui/icons";

/** Yellow invitation to the Challenger mode, shown at the top of the journey screens. */
export function ChallengerButton() {
  // TODO(CHA-01): explain the Challenger mode out loud and open it.
  return (
    <button
      type="button"
      className="flex min-h-touch items-center gap-sm rounded-control bg-highlight px-md text-hint font-bold text-on-highlight"
    >
      <StarIcon />
      Gagner des points
    </button>
  );
}
