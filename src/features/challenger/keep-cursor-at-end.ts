import type { SyntheticEvent } from "react";

/** onSelect of a digits field: the cursor stays at the end, so typing or erasing only ever touches the last digit. */
export function keepCursorAtEnd(event: SyntheticEvent<HTMLInputElement>) {
  const field = event.currentTarget;
  const end = field.value.length;
  if (field.selectionEnd !== end) field.setSelectionRange(end, end);
}
