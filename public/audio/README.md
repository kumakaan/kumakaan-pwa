# Audios d'interface

Il n'y a aucune voix synthétique dans l'app : une phrase n'est dite que si un vrai audio enregistré existe pour la langue. Sans audio, rien n'est dit (le texte français reste affiché).

## Ce qui est ici

Seuls les noms de langue sont des fichiers de ce dossier (`language-name.mp3`, dit dans la langue : « Pular », « Sosso », « Maninka »). Format : MP3 mono, de préférence 64 kbit/s, sans silence au début ni à la fin.

## Ce qui vient du back-office

Les 4 guides vocaux de chaque langue (choisir la langue, consentement, aucune mission, consigne de mission) viennent du pack de la langue, enregistré dans le back-office. Ils ne sont pas dans ce dossier.

Les autres phrases de `src/config/voice.ts` n'ont pas d'audio : elles ne sont que du texte à l'écran.
