import { BackspaceIcon } from "@/components/ui/icons";

const keyClasses =
  "flex h-action items-center justify-center rounded-control border border-border bg-surface text-title font-bold text-text";

const digitRows = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
] as const;

type DigitKeypadProps = {
  onDigit: (digit: string) => void;
  onErase: () => void;
};

/** Big numeric keypad for people who read little: three columns, zero at the bottom, an erase key. */
export function DigitKeypad({ onDigit, onErase }: DigitKeypadProps) {
  return (
    <div className="grid w-full grid-cols-3 gap-sm">
      {digitRows.flat().map((digit) => (
        <button key={digit} type="button" aria-label={digit} onClick={() => onDigit(digit)} className={keyClasses}>
          {digit}
        </button>
      ))}
      <span aria-hidden="true" />
      <button type="button" aria-label="0" onClick={() => onDigit("0")} className={keyClasses}>
        0
      </button>
      <button type="button" aria-label="Effacer le dernier chiffre" onClick={onErase} className={keyClasses}>
        <BackspaceIcon />
      </button>
    </div>
  );
}
