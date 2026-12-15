// TODO(legal): this text must be validated legally before going to production.
// It is a plain-language draft written from the features of the app, not legal advice.
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PageShell } from "@/components/ui/page-shell";
import { AppHeader } from "@/features/challenger/app-header";
import { appConfig } from "@/config/app";

export const metadata: Metadata = { title: `Conditions d'utilisation - ${appConfig.name}` };

function Section({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="flex scroll-mt-lg flex-col gap-sm">
      <h2 className="text-label font-bold">{title}</h2>
      {children}
    </section>
  );
}

/** Terms of use and privacy, in plain French. */
export default function TermsPage() {
  return (
    <PageShell>
      <AppHeader back={{ href: "/" }} title="Conditions d'utilisation" hidePoints />
      <main className="flex flex-col gap-lg text-hint">
        <p>
          Voici, en mots simples, ce que fait {appConfig.name} de votre voix et de vos informations. Prenez le
          temps de lire, ou demandez à une personne de confiance de vous lire ce texte.
        </p>

        <Section title="À quoi sert votre voix">
          <p>
            {appConfig.name} collecte des voix pour que nos langues guinéennes (pular, soussou, malinké et kpelé)
            existent sur les téléphones : reconnaissance de la parole, traduction, outils pour apprendre et
            garder nos langues vivantes.
          </p>
        </Section>

        <Section title="Votre accord">
          <p>
            Avant de parler, on vous explique cela à voix haute, puis on vous demande votre accord avec le bouton
            vert. Vous pouvez refuser avec le bouton rouge : rien n&apos;est alors enregistré. Nous gardons la
            date de votre accord. Vous êtes majeur, ou une personne majeure est avec vous.
          </p>
        </Section>

        <Section title="Ce que nous faisons de vos enregistrements">
          <ul className="flex list-disc flex-col gap-xs pl-md">
            <li>Vos voix sont écoutées par d&apos;autres contributeurs pour vérifier qu&apos;elles sont bonnes.</li>
            <li>Elles servent à construire des jeux de données pour les langues guinéennes.</li>
            <li>Elles ne sont jamais vendues et ne servent pas à vous suivre ou à vous identifier.</li>
          </ul>
        </Section>

        <Section id="confidentialite" title="Les informations gardées">
          <ul className="flex list-disc flex-col gap-xs pl-md">
            <li>Sans compte : un identifiant anonyme créé sur votre téléphone, votre langue, vos voix.</li>
            <li>Avec un compte Challenger : votre numéro de téléphone ou votre email, pour envoyer le code et retrouver vos points.</li>
            <li>Si vous les donnez : votre région, votre âge, votre genre. Ces choix sont facultatifs.</li>
            <li>Vos points, votre série et le nombre de voix envoyées et validées.</li>
          </ul>
          <p>Votre numéro ou votre email ne sont jamais montrés aux autres contributeurs.</p>
        </Section>

        <Section title="Votre droit de supprimer votre compte">
          <p>
            Vous pouvez tout effacer quand vous voulez : dans « Mes points », touchez l&apos;icône de corbeille rouge (« Supprimer mon compte ») et
            confirmez deux fois. Vos voix sont alors supprimées de nos serveurs, votre numéro ou votre email sont effacés et
            votre téléphone est vidé. On ne peut pas revenir en arrière.
          </p>
        </Section>

        <Section title="Nous contacter">
          <p>
            Une question, une demande ? Écrivez à{" "}
            <a href={`mailto:${appConfig.contactEmail}`} className="font-semibold text-primary underline">
              {appConfig.contactEmail}
            </a>
            .
          </p>
        </Section>
      </main>
    </PageShell>
  );
}
