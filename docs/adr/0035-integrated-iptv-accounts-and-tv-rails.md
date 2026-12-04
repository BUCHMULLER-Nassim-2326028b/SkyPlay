# 0035 — IPTV intégrée, comptes et rails TV

Statut : accepté. Remplace la distribution IPTV par extension de l’ADR 0034, à la demande de l’utilisateur.

Le moteur appartient à `packages/iptv`. Il est généré dans les assets Android lors de `preBuild`, exécuté sur le worker natif et absent du registre des extensions. Paramètres → Télévision gère les playlists M3U/M3U8 et comptes Xtream ; les mêmes comptes sont sélectionnables dans l’espace TV et le volet du lecteur. IPTV.org est une source publique proposée, sans installation requise.

L’accueil TV utilise un rail natif continu : direct principal, bouquets et chaînes. Les catégories reprennent la barre native existante. Le lecteur utilise des lignes Kotlin dédiées, avec titres Jost, sous-titres de programmes, marqueur de chaîne active et ouverture latérale amortie. Les contrôles Android standard sont retirés de ce volet.

Les profils, réponses HTTP TV et historique de lecture sont chiffrés en AES-GCM avec Android Keystore. Les paramètres ordinaires ne contiennent pas les identifiants. Les comptes personnels ne sont exposés qu’au moteur intégré, pas aux extensions. Les origines personnelles sont autorisées à partir des adresses explicitement enregistrées, avec leur protocole et port. Le support HTTP nécessaire aux serveurs IPTV est activé dans Android ; les transports des autres fournisseurs restent limités à leurs domaines HTTPS. Le lecteur accepte HLS et MPEG-TS pour une session TV ; la VOD garde son contrat précédent.

Xtream demande les chaînes par catégorie, puis l’EPG court uniquement pour les chaînes visibles. Les groupes M3U sont conservés sans catégorisation inventée. Chaque compte conserve une sélection distincte dans l’interface. Les anciens profils sont copiés vers le stockage intégré sans effacer leur fichier d’origine.

À la demande explicite de l’utilisateur, aucun test supplémentaire n’est lancé après sa consigne. Les derniers ajustements visuels et l’intégration finale des comptes restent à vérifier sur appareil ; aucun compte Xtream réel n’a été fourni pour une authentification de bout en bout.
