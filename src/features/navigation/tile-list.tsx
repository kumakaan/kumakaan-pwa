import type { ReactNode } from "react";
import { CheckIcon, LargeIcon } from "@/components/ui/icons";

/** Check of an item finished during the visit. */
export function DoneMark() {
  return (
    <span className="flex rounded-full bg-primary p-sm text-on-primary">
      <LargeIcon>
        <CheckIcon />
      </LargeIcon>
    </span>
  );
}

type TileListProps<Item extends { id: string }> = {
  items: Item[];
  /** Items finished during the visit: shown with a check, no longer tappable. */
  done: ReadonlySet<string>;
  /** Name of a tile for screen readers, from its place in the list (1 for the first). */
  label: (position: number) => string;
  /** Said after the name of a finished tile, for screen readers. */
  doneLabel: string;
  /** What the tile shows: a picture or an icon, recognised without reading. */
  content: (item: Item, done: boolean) => ReactNode;
  onOpen: (id: string) => void;
};

/**
 * Square tiles of the items, two columns on a phone and four on a computer. A tap opens the item. An item finished
 * during the visit keeps its place with a check until the screen is left.
 */
export function TileList<Item extends { id: string }>({
  items,
  done,
  label,
  doneLabel,
  content,
  onOpen,
}: TileListProps<Item>) {
  return (
    <ul className="grid grid-cols-2 gap-md web:grid-cols-4">
      {items.map((item, index) => {
        const name = label(index + 1);
        return (
          <li key={item.id}>
            {done.has(item.id) ? (
              <div className="relative flex aspect-square w-full overflow-hidden rounded-card bg-primary-soft text-text">
                {content(item, true)}
                <span className="sr-only">
                  {name}, {doneLabel}
                </span>
              </div>
            ) : (
              <button
                type="button"
                aria-label={name}
                onClick={() => onOpen(item.id)}
                className="relative flex aspect-square w-full overflow-hidden rounded-card border border-border-strong bg-background text-text"
              >
                {content(item, false)}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
