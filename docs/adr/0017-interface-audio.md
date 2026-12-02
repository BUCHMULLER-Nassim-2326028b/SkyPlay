# ADR 0017 — Sons d’interface embarqués

Statut : accepté, 2 décembre 2026.

## Décision

Les sept sons fournis par l’utilisateur sont renommés `ui_page_left`, `ui_page_right`, `ui_select`, `ui_back`, `ui_welcome`, `ui_move` et `ui_tile_select`, puis embarqués comme ressources MP3 Android. Voir la provenance et les empreintes dans [INTERFACE_AUDIO](../references/INTERFACE_AUDIO.md).

Kotlin précharge les sons avec `SoundPool`. Le lecteur utilise les attributs de sonification système, un gain de 0,65 et un seul flux : une nouvelle action remplace le son précédent sans file d’attente ni temporisation de navigation. Un son pas encore chargé est ignoré ; son arrivée tardive ne rejoue pas un ancien appui. La pause de l’activité coupe les flux et empêche les lectures hors premier plan. La destruction libère les ressources. Aucun focus audio exclusif ni modification globale des sons Android n’est demandé.

Les changements de catégorie natifs jouent le son gauche/droite seulement lorsqu’une destination existe. Dans le rail, l’activité compare les groupes réellement focalisés avant et après le déplacement ; les mouvements dans une même grille, les bords et les restaurations programmatiques restent silencieux. La barre native déclenche son propre changement tant que le focus reste sur elle. Les chemins tactiles, d’accessibilité et de repli JS jouent la même direction sans redoubler le retour natif.

Après correction demandée à l’écoute par l’utilisateur, les deux ressources de slide sont permutées dans le lecteur commun : la commande logique `page-right` utilise le fichier fourni Page Left, et `page-left` utilise Page Right. Le défilement du contenu suit l’axe opposé à la navigation. Les appelants conservent leurs directions logiques et tous les chemins partagent cette correspondance unique.

`MetroTile` distingue son apparence : une tuile déclenche Select Xbox One à l’activation acceptée, avant une éventuelle rotation ; les boutons, filtres, commandes de services, favoris et clavier utilisent Select A. Les retours et la fermeture du panneau jouent Back dans leurs gestionnaires ; leurs commandes désactivent le son générique pour éviter deux sons. L’ouverture du panneau joue Select A dans son gestionnaire commun, y compris via Menu physique. La saisie physique réutilise Select A après validation de son événement ; un événement ignoré pendant le menu ne doit rien jouer.

L’activité joue Select B seulement si une flèche change réellement la vue focalisée. Les bords sans déplacement, la relâche et les restaurations programmatiques restent silencieux. Un franchissement horizontal de groupe conserve Page Left/Right à la place de Select B. Welcome est déclenché à la première révélation effective d’une tuile dans l’animation initiale, une seule fois pour le lecteur actif ; les délais des autres tuiles et les changements de page ne le rejouent pas. Une apparition sans animation ne le déclenche pas.

Les clics Android sont désactivés dans le thème et sur les Pressable. `DefaultSoundGuard` désactive aussi les effets sur tout l’arbre de fenêtre au montage, à la reprise et après les layouts, pour couvrir les vues ajoutées ou recyclées. Au focus et avant le traitement des touches, seule la chaîne d’ancêtres est parcourue, sans mesurer ni rescanner la grille à chaque déplacement.

Le `SoundManager` standard de React Native appelle directement `AudioManager.playSoundEffect`, indépendamment des attributs des vues. `SilentSoundPackage` le remplace par un TurboModule silencieux compatible avec son spec, explicitement autorisé à remplacer le module existant. Ce package est enregistré au point de composition de l’application ; node_modules n’est pas modifié. `SkyPlayInterfaceAudio` et SoundPool restent distincts et actifs. Aucun flux audio ni paramètre système global n’est coupé. Seuls les sons par défaut de cette application sont neutralisés.

L’activité consomme aussi les flèches non traitées par les composants : elle utilise leur `focusSearch` natif puis demande le focus sur la cible, afin de préserver les liens et guides existants sans laisser le repli de ViewRoot rejouer un effet système. Les relâches et les bords sont consommés sans déplacement supplémentaire. Cette politique doit être validée sur appareil pour les guides de focus, le clavier et les listes ; elle ne bloque pas Retour, Menu ou le volume.

Le module `SkyPlayInterfaceAudio` est optionnel côté JS : un ancien APK ou une panne audio ne bloque aucune action et ne lance pas un autre son de remplacement.

## Validation et limites

Les tests JS vérifient la direction des changements, les destinations inchangées ou invalides silencieuses, le repli sans module, les activations désactivées, la distinction tuiles/commandes et l’absence de double son pour Retour/Menu. La copie des sept fichiers est vérifiée par empreinte. Les tests ne valident pas le décodage SoundPool, le volume, la latence, les déplacements natifs, Welcome ni l’absence effective des sons Android sur la TV TCL. Aucun bundle ni APK n’est compilé conformément à la consigne utilisateur. Un nouvel APK contenant les ressources et le module est nécessaire pour entendre ces sons.
