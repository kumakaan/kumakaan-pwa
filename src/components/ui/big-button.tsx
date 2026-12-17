import type { ButtonHTMLAttributes, ReactNode } from "react";

// Full class names, so Tailwind finds them in the source.
const toneClasses = {
  // The main filled action is the only button with a (soft) shadow.
  primary: "bg-primary text-on-primary shadow-md",
  success: "bg-success text-on-success",
  danger: "bg-danger text-on-danger",
  rec: "bg-rec text-on-rec",
  accent: "bg-accent text-on-accent",
  // Outlined: white (or dark) page color inside, a clear edge, for the lesser action.
  light: "border-2 border-border-strong bg-background text-text",
} as const;

const shapeClasses = {
  // The one main action of a screen: very tall, full width on mobile, a normal centered button on the web.
  main: "min-h-main w-full whitespace-nowrap flex-row rounded-action px-md text-label font-bold web:w-auto web:min-w-button web:self-center web:px-lg",
  // Secondary action: full width on mobile (the label may wrap on two lines), a normal centered button on the web.
  wide: "min-h-key w-full flex-row rounded-action px-md py-xs text-center text-hint font-semibold web:w-auto web:min-w-button web:self-center web:whitespace-nowrap web:px-lg",
  // Big choices side by side (yes / no): icon above the word.
  choice: "h-choice w-full flex-col whitespace-nowrap rounded-card text-label font-bold",
  // The record button.
  round: "size-mic flex-col whitespace-nowrap rounded-full text-label font-bold",
} as const;

type BigButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "type"> & {
  tone: keyof typeof toneClasses;
  shape: keyof typeof shapeClasses;
  icon: ReactNode;
  label: string;
};

/** Very large action button: an icon and a short word on one line, for people who read little. */
export function BigButton({ tone, shape, icon, label, ...props }: BigButtonProps) {
  return (
    <button
      type="button"
      className={`flex items-center justify-center gap-sm disabled:opacity-60 ${toneClasses[tone]} ${shapeClasses[shape]}`}
      {...props}
    >
      {icon}
      {label}
    </button>
  );
}
