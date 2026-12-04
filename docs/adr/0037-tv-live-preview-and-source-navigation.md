# 0037 — Aperçu TV en lecture et navigation des sources

Statut : accepté.

> La portée de l’aperçu en arrière-plan décrite ici est remplacée par [ADR 0038](0038-tv-home-preview-and-scroll-cue.md) : le direct ne reste visible que sur l’accueil « À la une ».

## Contexte

L’accueil TV mettait en avant la dernière chaîne regardée sans reprendre réellement son flux. Le sélecteur horizontal mélangeait les sources à la navigation de la page, et Retour dans le lecteur pouvait d’abord masquer les contrôles sans revenir à l’écran TV.

## Décision

Quand l’espace TV est actif et qu’une dernière chaîne valide existe, une vue native Media3 intégrée lit son flux avec le son derrière l’accueil, les chaînes et le guide. Cette vue possède son propre ExoPlayer, libère le lecteur lorsqu’elle est masquée, détachée ou que l’activité passe en arrière-plan, et ne partage jamais un player avec `PlaybackActivity`. Une erreur de flux est signalée à l’interface ; les flux alternatifs de la chaîne sont essayés avant de l’afficher.

L’aperçu et son image de secours couvrent le viewport entier. Le contenu éditorial reste centré sur le canevas TV ; les panneaux n’assombrissent que leurs propres surfaces, la navigation reste transparente avec une ombre locale sur les libellés, et la transition TV ne réduit pas l’opacité de la vidéo.

Le choix de source devient un panneau latéral à focus piégé. La sélection ou Retour referme le panneau et restaure le focus sur son déclencheur. Dans le lecteur, Retour depuis un sous-menu revient à la liste, Retour depuis la liste ferme le panneau, puis Retour quitte le lecteur. Les contrôles visibles ne constituent plus une étape intermédiaire implicite.

L’aperçu audible n’utilise que la chaîne déjà mémorisée : aucune première chaîne n’est lancée silencieusement en substitut. L’ouverture d’un panneau de navigation, la sortie de l’espace TV et la pause de l’activité arrêtent l’aperçu ; passer de l’accueil aux chaînes ou au guide le conserve.

## Conséquences

Le gestionnaire natif TV enregistre `SkyPlayTVPreview` et utilise une surface texture pour permettre le rendu des contrôles React au-dessus de la vidéo. Un APK Android reconstruit est nécessaire. Le flux peut demander une attention immédiate puisqu’il joue avec le son ; son état est indiqué dans le hero de l’accueil. Les tests de parcours vérifient l’état d’activation et le Retour, mais la lecture audible et le focus physique doivent aussi être validés sur un appareil Android TV.
