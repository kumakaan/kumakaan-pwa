/**
 * The two views of a screen that goes through items one at a time (Parler: missions, Écouter: voices): one item
 * (`path`) or the list of items (`path?vue=liste`). The view lives in the address so the back button of the phone
 * leads back from an item to the list, but changing it never reloads the page: the items, their files and what
 * the person was doing stay in memory (Next.js follows the native history calls without a navigation).
 * Read from the router, so every way to the address (tab, navbar, back button) shows the matching view.
 */
import { useSearchParams } from "next/navigation";
import { useCallback, useLayoutEffect, useRef } from "react";

export type ListView = "item" | "list";

/** The view in the address. The page using it sits in a Suspense boundary (static page). */
export function useListView(): ListView {
  return useSearchParams().get("vue") === "liste" ? "list" : "item";
}

/** Shows a view: `push` adds a step the back button undoes, `replace` does not. */
export function showListView(path: string, view: ListView, how: "push" | "replace"): void {
  const url = view === "list" ? `${path}?vue=liste` : path;
  if (how === "push") window.history.pushState(null, "", url);
  else window.history.replaceState(null, "", url);
}

export type ListNavigation = {
  view: ListView;
  /** True once the list was shown during the visit: after the action of an item, the list comes back. */
  listUsed: () => boolean;
  /** From an item to the list. Back to the list it came from when the item was opened from a tile. */
  openList: () => void;
  /** Back button of the list: the item the person was on, or the one selected. */
  closeList: () => void;
  /** Shows the item the caller just selected from a tile: the back button of the phone leads to the list again. */
  showTileItem: () => void;
};

/**
 * Moves between the item and the list of a screen. Once the person used the list during the visit, the action of an
 * item leads back to it (`listUsed`); otherwise the next item follows: no extra step for the person who never opens
 * the list.
 */
export function useListNavigation(path: string): ListNavigation {
  const view = useListView();
  const listUsed = useRef(false);
  // The item on screen was opened from a tile: the back button of the phone leads to the list again.
  const openedFromList = useRef(false);
  // Set by a tap on a tile, until the item view shows: any other way back to the item (tab, navbar, back button)
  // is not "opened from the list".
  const tileTapped = useRef(false);
  // The list was opened from an item: its back button undoes that step.
  const listOverItem = useRef(false);

  // Next.js keeps the state of a page that was left: the next visit starts without the list.
  useLayoutEffect(
    () => () => {
      listUsed.current = false;
      openedFromList.current = false;
      tileTapped.current = false;
      listOverItem.current = false;
    },
    [],
  );

  useLayoutEffect(() => {
    if (view === "list") {
      listUsed.current = true;
      openedFromList.current = false;
      return;
    }
    openedFromList.current = tileTapped.current;
    tileTapped.current = false;
    // Back on the item without a tile (back button, tab, navbar): the step to the list is gone or left behind.
    if (!openedFromList.current) listOverItem.current = false;
  }, [view]);

  const openList = useCallback(() => {
    listUsed.current = true;
    if (openedFromList.current) {
      window.history.back();
      return;
    }
    listOverItem.current = true;
    showListView(path, "list", "push");
  }, [path]);

  const closeList = useCallback(() => {
    if (listOverItem.current) window.history.back();
    else showListView(path, "item", "replace");
  }, [path]);

  const showTileItem = useCallback(() => {
    tileTapped.current = true;
    showListView(path, "item", "push");
  }, [path]);

  const isListUsed = useCallback(() => listUsed.current, []);

  return { view, listUsed: isListUsed, openList, closeList, showTileItem };
}
