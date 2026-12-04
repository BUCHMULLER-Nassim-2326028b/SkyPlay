# ADR 0031 — Catalogues locaux par générations et messages système

Statut : accepté — 3 décembre 2026.

## Problème

Une recherche ou un changement de filtre ne doit plus lancer un parcours du site fournisseur. Le catalogue doit rester utilisable pendant son actualisation, après une erreur et après le redémarrage de l’application. Les extensions doivent disposer d’un retour d’état commun sans créer leurs propres notifications ou prendre le focus.

## Décision

Une extension vidéo installée peut déclarer `catalogueSnapshot` et fournir `catalogBuild({cursor?})`. Le SDK public définit cette capacité, ses paramètres, les pages et les messages. Le coordinateur Kotlin appelle une page à la fois sur un worker dédié du runtime installé. Aucun détail, épisode, lecteur ou fichier image n’est préchargé par ce parcours.

Le fichier privé SQLite `catalogues.db` contient des générations, leurs entrées et un pointeur actif par extension. Chaque page validée, ses facettes et son curseur sont écrits dans une transaction. Une génération incomplète reste invisible aux lecteurs. La transaction finale publie seulement une génération terminée et non vide, sauf autorisation explicite du manifeste. Les modifications de configuration, désactivations et remplacements de paquet sont sérialisés avec la vérification précédant cette publication.

Les requêtes ordinaires utilisent exclusivement la base locale pour ces extensions : recherche normalisée sans accents, types, genres présents, langues, années et pagination de 48 éléments. Les curseurs indiquent leur génération ; la précédente génération complète reste disponible pour les curseurs déjà émis. Les générations plus anciennes sont nettoyées à la publication suivante. Les écrans conservent leurs cartes pendant la lecture du premier lot de remplacement.

Le coordinateur conserve un point de reprise après chaque page. Il mutualise les demandes, espace les pages de 750 ms et effectue deux reprises bornées d’une requête échouée. Après un échec complet, une minute de temporisation évite les boucles automatiques ; une actualisation explicite peut réessayer immédiatement. Les limites sont de 100 éléments par page, 2 000 pages et 50 000 œuvres par génération. Un curseur répété ou une page invalide interrompt la génération sans remplacer l’ancien catalogue.

La fréquence est un champ `select` déclaré par le paquet, exprimé en heures (`0` pour manuel, sinon 1 à 720). `contentSettings` distingue les options qui modifient le contenu des options de planification : changer la fréquence ne force pas une reconstruction inutile. Android `JobScheduler` conserve la tâche périodique après redémarrage. L’ouverture du catalogue assure aussi la première génération, la reprise et le rattrapage d’une échéance. L’horaire est indicatif : Android peut retarder ou interrompre le travail. Les téléchargements passent par un service lié pendant une génération, sans dépendance React Native dans le SDK.

Le ZIP Anime-Sama 0.7.0 adopte cette capacité. Le parcours réunit séparément Anime, Film et, selon son réglage, Autres ; Scans et Webtoon restent exclus. Une œuvre présente dans plusieurs sections est fusionnée par ID. Le tri d’ajout du fournisseur est conservé et le tri alphabétique est local. Le catalogue ne prétend pas disposer des notes, dates ou genres détaillés absents des cartes du site : les tris correspondants ne sont pas annoncés. Les métadonnées TMDB continuent de s’appliquer à la demande avec leur cache existant. Les fiches, saisons, versions, épisodes et liens conservent leurs appels en direct.

## Messages système

`skyplay.status.publish({id, text, level})` est disponible à toutes les extensions installées, indépendamment de la capacité catalogue. L’hôte préfixe l’ID par l’extension et valide le contenu : 400 caractères, quatre niveaux, au plus 20 publications par invocation. Le canal conserve 16 messages et remplace les mises à jour d’un même ID.

Le bandeau global utilise un `TextView` Kotlin avec défilement natif pour les textes longs, Jost et accent bleu. Il ne contient aucun élément focalisable. Une erreur prime sur une progression ; les messages terminés expirent après huit secondes. La progression expose un nombre de titres réellement enregistrés, sans pourcentage inventé. La réduction des animations remplace le défilement par une troncature. Le bandeau possède son propre abonnement React : chaque progression ne provoque pas un rendu du dashboard entier.

## Limites et validation

Le catalogue est construit sur chaque appareil ; ce choix ne centralise pas le parcours entre utilisateurs. Un parcours complet reste nécessaire à chaque actualisation, mais aucune recherche locale ne le relance. La base conserve les données textuelles et URL, pas un téléchargement intégral des affiches. Les extensions installées restent du code approuvé dans le processus auxiliaire de l’application, avec le même UID, et ne constituent pas une sandbox.

Les tests SQLite sur machine utilisent le schéma et l’instruction de publication de production pour vérifier l’isolation WAL et le rollback du pointeur. Ils ne remplacent pas un test Android de fermeture du processus pendant une génération. Les tests de contrat, client et pagination vérifient la lecture locale, l’attente initiale, les sources restées en direct et le rejet des réponses périmées. Le test Rhino utilise le paquet réellement généré et des réponses enregistrées, sans parcours complet du site. La planification et l’apparence du bandeau doivent encore être validées sur TV réelle.

## Correctifs de migration et de reprise — 3 décembre 2026

La version SQLite passe à 2. La migration ajoute les colonnes `facets` et `error` uniquement si elles manquent, pour les deux variantes de base v1 utilisées pendant le développement. Elle conserve les générations et les entrées. Le statut expose aussi les pages traitées, l’étape active et un code d’erreur borné. Le panneau affiche un indicateur d’activité et relit le statut pendant une génération ; il ne conserve pas un faux état de chargement après l’arrêt du worker.

Les réponses IPC passent par `AddonReply.remote` : le callback local est reparcellisé en `android.os.ResultReceiver` avant son envoi. Cela évite de transmettre le nom de sa classe anonyme, que le processus distant ne pouvait pas charger. Le service fixe également le classloader du paquet reçu par Messenger.

Une déconnexion inattendue du service est une erreur, distincte d’une annulation demandée. Après un échec, les lectures et événements UI ne relancent plus la même signature de construction. Un marqueur persistant bloque cette reprise jusqu’à une nouvelle demande explicite, une configuration différente ou la prochaine tâche périodique, avec temporisation minimale après erreur. Une interruption volontaire bloque les reprises immédiates dans le processus courant ; une fermeture réelle du processus conserve la reprise au prochain démarrage. La future de construction se termine après le retrait du worker actif, pour ne pas exposer un état terminé encore marqué en cours.

L’instrumentation Android `CatalogueRegressionInstrumentation` vérifie le véritable échange Binder, l’ouverture du schéma migré et un fournisseur local délibérément en échec : cinq consultations consécutives ne doivent pas redémarrer sa génération. Cette vérification n’utilise aucun réseau et conserve les données des services existants.
