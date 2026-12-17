/**
 * The two views of the Parler screen: one mission at a time (`/mission`) or the list of missions
 * (`/mission?vue=liste`). The view lives in the address so the back button of the phone leads back from a
 * mission to the list, but changing it never reloads the page: the missions, their pictures and the take
 * waiting for "Garder" stay in memory (Next.js follows the native history calls without a navigation).
 */
import { useSyncExternalStore } from "react";

export type MissionView = "mission" | "list";

const listQuery = "vue=liste";
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("popstate", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("popstate", listener);
  };
}

function currentView(): MissionView {
  return new URLSearchParams(window.location.search).get("vue") === "liste" ? "list" : "mission";
}

/** The view in the address; the single mission until the page runs in the browser. */
export function useMissionView(): MissionView {
  return useSyncExternalStore(subscribe, currentView, () => "mission");
}

/** Shows a view: `push` adds a step the back button undoes, `replace` does not. */
export function showMissionView(view: MissionView, how: "push" | "replace"): void {
  const url = view === "list" ? `/mission?${listQuery}` : "/mission";
  if (how === "push") window.history.pushState(null, "", url);
  else window.history.replaceState(null, "", url);
  listeners.forEach((listener) => listener());
}
