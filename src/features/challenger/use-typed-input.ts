import { useSyncExternalStore } from "react";

/** Web layout (768px and more) with a precise pointer: a real keyboard is there, no on-screen keypad. */
const typedInputQuery = "(min-width: 48rem) and (pointer: fine)";

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia(typedInputQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/** True when the person types with a keyboard (computer), false on a phone or a touch tablet. */
export function useTypedInput(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(typedInputQuery).matches,
    () => false,
  );
}
