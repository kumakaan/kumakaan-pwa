import { languages, type LanguageColor } from "@/config/languages";

// Full class names, so Tailwind finds them in the source.
const languageClasses: Record<LanguageColor, string> = {
  pular: "bg-pular text-on-pular",
  soussou: "bg-soussou text-on-soussou",
  malinke: "bg-malinke text-on-malinke",
};

/** Home screen (SIM-01): pick a language, or open the Challenger mode. */
export default function Home() {
  return (
    <div className="mx-auto flex w-full max-w-content flex-1 flex-col gap-lg p-md">
      <header className="flex justify-end">
        {/* TODO(CHA-01): explain the Challenger mode out loud and open it. */}
        <button
          type="button"
          className="min-h-touch rounded-control bg-primary px-md text-hint font-bold text-on-primary"
        >
          Relever le défi
        </button>
      </header>

      <main className="flex flex-1 flex-col justify-center gap-md">
        <h1 className="text-center text-hint text-muted">Choisissez votre langue</h1>
        {/* TODO(SIM-01): light up each button in turn while it says its name, then open the consent. */}
        <ul className="flex flex-col gap-md">
          {languages.map((language) => (
            <li key={language.id}>
              <button
                type="button"
                className={`flex h-language w-full items-center justify-center rounded-action text-label font-bold ${languageClasses[language.color]}`}
              >
                {language.label}
              </button>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
