import type { ReactNode } from "react";
import { BackIcon } from "@/components/ui/icons";

/** Most dots shown: one batch of items. */
const maxDots = 10;

/** Four squares, like the tiles of the list. Same frame and stroke as the shared icons. */
export function ListIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="size-icon"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </svg>
  );
}

/** Round outlined button with an icon only: a lesser action, never a green fill. */
function RoundButton({
  label,
  icon,
  disabled,
  onClick,
}: {
  label: string;
  icon: ReactNode;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-touch shrink-0 items-center justify-center rounded-full border-2 border-border-strong bg-background text-text disabled:opacity-60"
    >
      {icon}
    </button>
  );
}

/** Dots of the items left, the filled one is on screen. A visual landmark only: no "3 of 10" to read. */
function PositionDots({ count, position }: { count: number; position: number }) {
  const shown = Math.min(count, maxDots);
  // Past ten items the dots follow the one on screen.
  const first = Math.min(Math.max(position - Math.floor(maxDots / 2), 0), count - shown);
  return (
    <div aria-hidden="true" className="flex min-w-0 flex-1 flex-wrap items-center justify-center gap-xs web:flex-none">
      {Array.from({ length: shown }, (_, offset) => (
        <span
          key={offset}
          className={`size-sm rounded-full border-2 ${
            first + offset === position ? "border-primary bg-primary" : "border-border-strong bg-background"
          }`}
        />
      ))}
    </div>
  );
}

export type ItemNavLabels = {
  /** Name of the row, for screen readers. */
  nav: string;
  previous: string;
  next: string;
  list: string;
};

type ItemNavProps = {
  labels: ItemNavLabels;
  /** Items left, the one on screen included. */
  count: number;
  /** Place of the item on screen among them. */
  position: number;
  /** True while leaving the item would lose what the person is doing. */
  locked: boolean;
  onStep: (direction: 1 | -1) => void;
  onList: () => void;
};

/**
 * Row above an item: previous item, where the person is, next item (skip this one), and the list.
 * The arrows go round; with a single item left they have nowhere to go and stay inactive.
 */
export function ItemNav({ labels, count, position, locked, onStep, onList }: ItemNavProps) {
  const alone = count < 2;
  return (
    <nav aria-label={labels.nav} className="flex items-center gap-sm web:col-span-2 web:justify-center web:gap-md">
      <RoundButton label={labels.previous} icon={<BackIcon />} disabled={locked || alone} onClick={() => onStep(-1)} />
      <PositionDots count={count} position={position} />
      <RoundButton
        label={labels.next}
        icon={
          <span className="flex rotate-180">
            <BackIcon />
          </span>
        }
        disabled={locked || alone}
        onClick={() => onStep(1)}
      />
      <RoundButton label={labels.list} icon={<ListIcon />} disabled={locked} onClick={onList} />
    </nav>
  );
}
