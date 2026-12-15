import type { ReactNode } from "react";

// Full class names, so Tailwind finds them in the source.
const widthClasses = {
  content: "max-w-content",
  wide: "max-w-wide",
  form: "max-w-form",
} as const;

type PageShellProps = {
  /** content: reading column, wide: screens with a grid, form: login card. */
  width?: keyof typeof widthClasses;
  children: ReactNode;
};

/**
 * One column for a whole screen. The outer frame has the width of the navbar;
 * the header and the body are children of the same inner column, so they
 * always start and end at the same edges.
 */
export function PageShell({ width = "content", children }: PageShellProps) {
  return (
    <div className="mx-auto flex w-full max-w-wide flex-1 flex-col px-md pb-lg pt-md web:pt-lg">
      <div className={`mx-auto flex w-full flex-1 flex-col gap-lg ${widthClasses[width]}`}>{children}</div>
    </div>
  );
}
