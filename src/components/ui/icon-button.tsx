import type { ButtonHTMLAttributes, ReactNode } from "react";

type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "type" | "title" | "aria-label"> & {
  icon: ReactNode;
  /** Name of the action: read by screen readers and shown as a tooltip. */
  label: string;
  /** Draws the icon in the error color, for an action that cannot be undone. */
  danger?: boolean;
};

/** Square button with an icon only; the keyboard focus ring comes from the global rule. */
export function IconButton({ icon, label, danger = false, ...props }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`flex size-touch shrink-0 items-center justify-center rounded-control border-2 border-border-strong bg-background disabled:opacity-60 ${
        danger ? "text-error-text" : "text-text"
      }`}
      {...props}
    >
      {icon}
    </button>
  );
}
