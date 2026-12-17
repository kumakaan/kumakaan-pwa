import type { Ref } from "react";

type CodeFieldProps = {
  ref?: Ref<HTMLInputElement>;
  /** Digits typed so far. */
  code: string;
  length: number;
  /** Digits only, never more than `length`. */
  onChange: (digits: string) => void;
  onEnter: () => void;
};

/**
 * Field for the code received by message: one box per digit to look at, and over them a real (invisible) field,
 * so the keyboard of the phone opens and the code can be pasted or filled by the phone.
 */
export function CodeField({ ref, code, length, onChange, onEnter }: CodeFieldProps) {
  return (
    <div className="relative">
      <input
        ref={ref}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        aria-label="Code reçu"
        autoFocus
        value={code}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, "").slice(0, length))}
        onPaste={(event) => {
          // A whole code replaces what was typed, even when it is copied with the text around it.
          const whole = event.clipboardData
            .getData("text")
            .match(/\d[\d\s]*/g)
            ?.map((group) => group.replace(/\s/g, ""))
            .find((digits) => digits.length === length);
          if (!whole) return;
          event.preventDefault();
          onChange(whole);
        }}
        // The cursor cannot be seen: it stays at the end, where the next digit goes.
        onSelect={(event) => {
          const { value, selectionEnd } = event.currentTarget;
          if (selectionEnd !== value.length) event.currentTarget.setSelectionRange(value.length, value.length);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") onEnter();
        }}
        className="peer absolute inset-none z-10 size-full text-title opacity-0"
      />
      <div
        aria-hidden="true"
        className="grid grid-cols-6 gap-xs rounded-control outline-focus peer-focus-visible:outline-4 peer-focus-visible:outline-offset-4"
      >
        {Array.from({ length }, (_, index) => (
          <span
            key={index}
            className={`flex h-key items-center justify-center rounded-control border-2 text-title font-bold ${
              index === code.length ? "border-primary" : "border-border-strong"
            }`}
          >
            {code[index] ?? ""}
          </span>
        ))}
      </div>
    </div>
  );
}
