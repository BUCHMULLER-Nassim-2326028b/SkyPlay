# ADR 0027 — Résolution longue et charge des catalogues TV

Statut : accepté, 3 décembre 2026.

Le moteur interrompait toute opération après huit secondes, le pont après douze et le transport HTTP après quatre. La résolution d'un épisode enchaîne plusieurs hôtes et ne doit pas partager ces limites avec le catalogue. Elle dispose désormais de 180 secondes d'exécution, avec une surveillance du pont à 190 secondes à partir du démarrage effectif. La file d'attente conserve une borne de 45 secondes. Les autres opérations ont vingt secondes d'exécution et trente secondes de surveillance. Le transport des sources autorise quinze secondes de connexion et trente secondes de lecture ; Media3 utilise ces mêmes délais de connexion/lecture.

Un worker distinct résout les sources, tandis qu'un autre traite les métadonnées. Le catalogue ne peut donc plus monopoliser la file du lecteur. `invokeRequest` associe un identifiant à chaque appel et `cancelRequest` rejette sa promesse, interrompt sa tâche et déconnecte sa connexion HTTP. L'arrêt d'un écran et Retour annulent uniquement la résolution concernée. Les lectures réseau peuvent encore dépendre des délais système, notamment pendant la résolution DNS ; leurs résultats périmés sont rejetés.

La fiche affiche un état d'attente couvrant aussi sa liste d'épisodes, avec indicateur natif et Annuler. Elle ne promet ni progression chiffrée ni lecture immédiate. Le champ UI `kind: remote` est retiré avant la validation du contrat de lecture : sa présence provoquait un rejet avant même d'atteindre Media3.

Le client partage sa liste d'extensions et les appels identiques de métadonnées. Les réponses valides restent cinq minutes, une heure pour les filtres, dans un cache borné à 32 entrées ; une mutation l'invalide et les échecs sont retirés. Les sources signées ne sont pas cachées. Les sessions de catalogue inactives ne s'abonnent plus aux mises à jour et les demandes encore en file peuvent être rejetées avant leur départ.

`ArtworkScope` suspend les images distantes des groupes non actifs sans retirer les tuiles du rail. Le décodage Android utilise `resizeMethod=resize`, sans fondu supplémentaire. Une file autorise deux montages d'images en chargement à la fois ; une entrée retirée ne monte pas son image. Une garde de quinze secondes libère la file en cas d'image bloquée : cette limite évite une file figée et ne garantit pas une borne stricte sur toutes les connexions réseau internes de Fresco. Les fenêtres des listes d'affiches sont réduites.

Les tests simulent trente secondes d'attente, une réponse tardive après annulation, la validation du contrat Media3, la déduplication et la file d'images. La fluidité et la mémoire sur TV ne sont pas mesurées par ces tests. Les changements de délais et d'annulation exigent un APK reconstruit ; le ZIP Anime-Sama 0.3.0 reste compatible.
