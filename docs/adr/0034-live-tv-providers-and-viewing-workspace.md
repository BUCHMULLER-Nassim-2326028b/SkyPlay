# 0034 — Espace TV et fournisseurs de chaînes installables

Date : 4 décembre 2026. Statut : accepté. Complète et remplace les données de démonstration de l’ADR 0033.

## Décision

L’onglet TV du rail principal est une grande tuile de lancement. La télévision possède une route autonome avec À la une, Chaînes et Guide TV. Le dernier programme regardé fournit le fond quand son image existe ; sinon le logo de chaîne sert de repli. VOD et radio n’appartiennent pas à cet espace. Le module intégré SkyPlay TV ne génère plus aucune chaîne ou émission fictive.

Les fournisseurs installables de catégorie `live-tv` implémentent `LiveTVAddonEntrypoint` dans le SDK public : pays, chaînes paginées par pays/groupe et programmes par identifiant de feed. Les réponses sont validées dans le client, indépendamment du fournisseur. Les capacités VOD et métadonnées conservent leurs chemins existants. L’extension IPTV.org est livrée séparément en ZIP ; ses groupes restent propres à la playlist sélectionnée.

Le navigateur affiche des cartes de chaînes avec programme courant et progression quand les horaires existent. Les programmes absents sont signalés ; aucune émission synthétique ne remplit le guide. La grille temporelle de l’ADR 0033 est réutilisée avec lignes virtualisées, pagination et données réelles. Les programmes visibles sont demandés par huit, les chaînes par quarante. La navigation interne garde pays, groupe et sélections par contexte. Les requêtes annulées ne peuvent remplacer la nouvelle sélection.

Un cache HTTP natif optionnel (`cacheSeconds`) utilise des fichiers atomiques, par paquet/version/URL, dans un budget de 64 Mo. Les réponses avec Referer ou credentials ne sont pas mises en cache. Les données publiques périmées peuvent servir de repli réseau jusqu’à sept jours ; ce repli ne renouvelle pas leur date. Le guide possède un worker distinct pour ne pas bloquer les listes de chaînes.

Le lecteur Media3 existant reçoit une session TV validée. Un volet Kotlin gauche contient pays, groupe, chaînes et horaires ; Haut/Bas l’ouvre, OK change de chaîne, Retour ferme les niveaux. Ses touches ne passent pas par les contrôles VOD lorsqu’il est ouvert. Les variantes HLS sont essayées successivement. Un fichier privé conserve la dernière chaîne effectivement lue sans effacer l’historique à la désactivation du fournisseur.

## Limites

La première extension accepte uniquement HLS HTTPS. Les programmes dépendent d’un guide communautaire externe et ne couvrent pas toutes les chaînes. Le dernier logo est un repli visuel, pas une capture de vidéo. Les suggestions ne sont pas un système personnalisé. L’application et le ZIP doivent être mis à jour ensemble pour les opérations natives ; les plugins partagent le processus, sans sandbox revendiquée.
