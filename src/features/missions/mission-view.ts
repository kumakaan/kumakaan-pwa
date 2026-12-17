/**
 * The two views of the Parler screen: one mission at a time (`/mission`) or the list of missions
 * (`/mission?vue=liste`). The view lives in the address so the back button of the phone leads back from a
 * mission to the list, but changing it never reloads the page: the missions, their pictures and the take
 * waiting for "Garder" stay in memory (Next.js follows the native history calls without a navigation).
 * Read from the router, so every way to the address (tab, navbar, back button) shows the matching view.
 */
import { useSearchParams } from "next/navigation";

export type MissionView = "mission" | "list";

/** The view in the address. The page using it sits in a Suspense boundary (static page). */
export function useMissionView(): MissionView {
  return useSearchParams().get("vue") === "liste" ? "list" : "mission";
}

/** Shows a view: `push` adds a step the back button undoes, `replace` does not. */
export function showMissionView(view: MissionView, how: "push" | "replace"): void {
  const url = view === "list" ? "/mission?vue=liste" : "/mission";
  if (how === "push") window.history.pushState(null, "", url);
  else window.history.replaceState(null, "", url);
}
