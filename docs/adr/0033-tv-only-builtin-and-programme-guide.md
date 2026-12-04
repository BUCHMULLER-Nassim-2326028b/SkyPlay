# 0033 — Service intégré TV et grille de programmes

Date : 4 décembre 2026. Statut : accepté.

## Contexte

Les extensions installées fournissent désormais la VOD réelle. Le catalogue fictif intégré polluait les découvertes, les services et les fiches ; la section TV doit évoluer vers une composition inspirée de OneGuide.

## Décision

Supprimer le paquet de production MockPlugin et enregistrer `@skyplay/tv-plugin`, nommé SkyPlay TV (`org.skyplay.tv`), uniquement avec `live-tv` et `epg`. Le registre intégré ne contient aucune VOD. Les anciennes œuvres fictives sont déplacées dans `tests/fixtures`, injectées au point de composition des tests de parcours sans import depuis les écrans. Les données utilisateur ne sont pas supprimées ; le discriminant de source historique reste validé pour compatibilité.

Ajouter `TVProgramSchema` au SDK public et `programs?` aux chaînes : identifiants uniques, timestamps en millisecondes, intervalles positifs, ordonnés et sans chevauchement. Le champ optionnel préserve les anciens fournisseurs. Leur seul intervalle courant peut être adapté, sans inventer des épisodes de grille futurs.

Le guide affiche des cellules proportionnelles aux horaires, les chaînes à gauche et les détails du programme focalisé au-dessus. La fenêtre couvre trois heures et avance par commandes de 90 minutes ; Maintenant revient au programme courant. Les lignes sont mémorisées et la mise à jour des détails ne les remonte pas. Le minuteur du guide est suspendu quand son groupe est inactif. Le routage suit les capacités : les services TV ouvrent le guide et sont exclus des services vidéo.

## Limites

SkyPlay TV reste une démonstration hors ligne de six chaînes : aucun flux réel, enregistrement ou import XMLTV/M3U. L’activation d’un programme indique cette limite. La navigation spatiale, le défilement natif et la lisibilité doivent encore être vérifiés sur téléviseur ; les tests de composants ne valident pas ces propriétés physiques.
