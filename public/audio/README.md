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

Les mêmes 19 fichiers dans chacun des dossiers `pular/`, `soussou/` et `malinke/`, soit 57 fichiers.

| Fichier | Phrase |
|---|---|
| `language-name.mp3` | Le nom de la langue dit dans la langue : « Pular », « Sosso », « Maninka » |
| `welcome.mp3` | Bienvenue sur Kumakaan |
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
| `install.mp3` | Ajoutez Kumakaan à l'écran d'accueil de votre téléphone. |
| `challenger-invite.mp3` | Gagnez des points avec votre voix : créez votre compte. |

Ajouter une phrase : une ligne dans `src/config/voice.ts`, une ligne dans ce tableau, puis les trois fichiers.
