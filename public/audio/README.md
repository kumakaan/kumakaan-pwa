# Audios d'interface

L'app dit chaque phrase d'interface dans la langue choisie (MOB-06). Les fichiers n'existent pas encore : ils seront enregistrés par un locuteur de chaque langue (section 10 de `docs/kumakaan-fonctionnalites.md`).

## Convention

```
public/audio/<langue>/<clé>.mp3
```

- `<langue>` : `pular`, `soussou` ou `malinke` (champ `audioFolder` de `src/config/languages.ts`).
- `<clé>` : clé de la phrase dans `src/config/voice.ts`, qui donne aussi le texte d'appoint en français.
- Format : MP3 mono, de préférence 64 kbit/s, sans silence au début ni à la fin.

Le service worker garde tous ces fichiers sur le téléphone dès la première visite : un fichier absent est simplement ignoré.

## Fichiers attendus

Les mêmes 34 fichiers dans chacun des dossiers `pular/`, `soussou/` et `malinke/`, soit 102 fichiers.

| Fichier | Phrase |
|---|---|
| `language-name.mp3` | Le nom de la langue dit dans la langue : « Pular », « Sosso », « Maninka » |
| `welcome.mp3` | Bienvenue sur Koumakaan |
| `consent.mp3` | Explication du consentement, puis : bouton vert pour accepter, rouge pour refuser |
| `consent-refused.mp3` | Pas de problème. Vous pouvez revenir quand vous voulez. |
| `tap-to-speak.mp3` | Appuyez pour parler |
| `listen-to-your-voice.mp3` | Écoutez votre voix |
| `keep-or-retry.mp3` | Gardez ou recommencez |
| `saved.mp3` | Merci, c'est enregistré |
| `too-short.mp3` | C'est trop court. Recommencez. |
| `too-long.mp3` | C'est trop long. Recommencez. |
| `too-quiet.mp3` | On vous entend mal. Parlez plus fort. |
| `no-connection.mp3` | Pas de connexion, on enverra plus tard |
| `judge-voice.mp3` | Écoutez cette voix, est-elle correcte ? |
| `judge-none.mp3` | Il n'y a pas de voix à écouter pour le moment. Revenez plus tard. |
| `judge-thanks.mp3` | Merci, vous avez tout écouté. |
| `judge-offline.mp3` | Pas de connexion. Essayez encore quand le réseau revient. |
| `allow-microphone.mp3` | Appuyez sur « Autoriser » pour que le téléphone entende votre voix. |
| `install.mp3` | Ajoutez Koumakaan à l'écran d'accueil de votre téléphone. |
| `challenger-invite.mp3` | Gagnez des points avec votre voix : créez votre compte. |
| `challenger-phone.mp3` | Tapez votre numéro de téléphone, puis appuyez sur le bouton pour recevoir votre code. |
| `challenger-email.mp3` | Écrivez votre email, puis appuyez sur le bouton pour recevoir votre code. |
| `challenger-code.mp3` | Un code vous a été envoyé. Tapez les 6 chiffres du code. |
| `challenger-code-wrong.mp3` | Ce code n'est pas le bon, essayez encore. |
| `challenger-code-expired.mp3` | Ce code n'est plus valable. Demandez un nouveau code. |
| `challenger-too-many.mp3` | Il y a eu trop d'essais. Demandez un nouveau code. |
| `challenger-too-many-requests.mp3` | Vous avez demandé trop de codes. Réessayez plus tard. |
| `challenger-bad-contact.mp3` | Ce numéro ou cet email ne semble pas correct. Vérifiez-le. |
| `challenger-already-linked.mp3` | Ce numéro ou cet email est déjà lié à un autre compte. Vous ne pouvez pas l'utiliser ici. |
| `challenger-send-failed.mp3` | Le code n'a pas pu partir. Essayez avec l'autre moyen, ou réessayez plus tard. |
| `challenger-failed.mp3` | Un problème est survenu. Réessayez dans un moment. |
| `challenger-region.mp3` | D'où venez-vous ? Touchez le nom de votre région. |
| `challenger-welcome.mp3` | Bravo, votre compte est créé. |
| `challenger-linked.mp3` | Vos points sont réunis avec votre compte. |
| `challenger-no-points.mp3` | Pas encore de points : enregistrez ou écoutez une voix. |

Ajouter une phrase : une ligne dans `src/config/voice.ts`, une ligne dans ce tableau, puis les trois fichiers.

## Phrases avec des nombres

Les phrases qui contiennent un nombre (les points, la série de jours, les essais restants) ne sont pas des fichiers audio : le nombre change à chaque fois. L'app compose le texte en français et le fait lire par la synthèse vocale du navigateur (`speakText`), dans toutes les langues. Elles n'ont donc ni ligne dans `src/config/voice.ts` ni fichier à enregistrer.
