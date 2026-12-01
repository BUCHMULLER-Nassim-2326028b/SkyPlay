# Suite du projet

La première tranche couvre les fondations, le dashboard et la validation du chemin SDK → gestionnaire → écrans. Elle n’atteint pas les critères du MVP complet du master prompt.

1. **Valider Android TV** : installer/configurer JDK et SDK, compiler, démarrer un AVD TV puis tester les six hubs à la télécommande. Corriger le focus, les densités, les débordements, TalkBack et les interruptions d’animations à partir de mesures réelles.
2. **Stabiliser Metro** : ajouter le stagger, Continuum et les tests des animations ; vérifier Live Tiles en veille et la restauration des listes virtualisées. Mesurer les performances en release sur matériel modeste.
3. **Persistance** : repositories SQLite, migrations transactionnelles, favoris, préférences et progression distincts des sources. Export/import sans secrets. Tests de récupération après interruption.
4. **Media Core** : œuvres canoniques, références fournisseur, disponibilités, saisons/épisodes et déduplication par identifiants fiables. Plusieurs instances de plugins avec cycles de vie distincts.
5. **Lecteur** : React Native Video/Media3 après vérification des versions ; médias autorisés, commandes télécommande, pause, reprise, audio, sous-titres et erreurs. Remplacer les seules sources fictives par un contrat réel documenté.
6. **IPTV** : parseurs M3U/M3U8 et XMLTV, playlists explicitement fournies par l’utilisateur, EPG temporel proportionnel et zapping.
7. **Plugins distants** : protocole HTTP versionné, client contrôlé, permissions explicites, origine/URL validées, limites de réponse, secrets Android et serveur de démonstration facultatif. Introduire ensuite dépôts et runtimes déclaratifs sans code arbitraire.
8. **Internationalisation** : dictionnaire anglais, langue configurable, formats et pluralisation. Intégrations indépendantes Jellyfin puis médias locaux, tests sur appareil et préparation d’une alpha.

Chaque étape doit livrer un résultat testable ; ne pas présenter une intégration, une sandbox ou une compatibilité codec comme disponible avant implémentation et vérification.
