import type { ButtonHTMLAttributes, ReactNode } from "react";

// Full class names, so Tailwind finds them in the source.
const toneClasses = {
  primary: "bg-primary text-on-primary",
  success: "bg-success text-on-success",
  danger: "bg-danger text-on-danger",
} as const;

const shapeClasses = {
  wide: "h-mic w-full rounded-action",
  round: "size-mic rounded-full",
} as const;

type BigButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "type"> & {
  tone: keyof typeof toneClasses;
  shape: keyof typeof shapeClasses;
  icon: ReactNode;
  label: string;
};

/** Very large action button: an icon and a short word, for people who read little. */
export function BigButton({ tone, shape, icon, label, ...props }: BigButtonProps) {
  return (
    <button
      type="button"
      className={`flex flex-col items-center justify-center gap-xs text-label font-bold ${toneClasses[tone]} ${shapeClasses[shape]}`}
      {...props}
    >
      {icon}
      {label}
    </button>
  );
}
