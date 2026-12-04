# ADR 0032 — Enrichissement limité au contenu visible

Statut : accepté — 4 décembre 2026.

Le catalogue généré reste paginé localement. Une page de données ne doit pas obliger la TV à enrichir et charger toutes ses affiches avant que l’utilisateur puisse poursuivre son parcours.

`useMetadataItems` accepte une fenêtre de présentation : indices et, si disponibles, identifiants des œuvres visibles. Ces œuvres passent en premier, suivies de huit éléments à venir et de quatre précédents. Les métadonnées des autres titres ne déclenchent aucun accès au cache natif ni requête réseau. L’identité de cette admission est conservée lorsque des éléments sont ajoutés hors de la fenêtre : un append ne doit pas annuler le matching déjà en cours. Les présentations restent identiques tant que leur source, leur correspondance et leurs réglages ne changent pas, y compris au-delà de 512 titres chargés.

Le dashboard n’enrichit que ses six œuvres affichables et suspend ce travail lorsqu’une route autonome est ouverte. Les aperçus du service se limitent à leurs trois affiches. Recherche et collections suivent la visibilité réelle de leur FlatList, dont les callbacks publics fournissent des indices de cartes même avec plusieurs colonnes. Les images éloignées restent suspendues sans retirer les tuiles du registre de focus.

La recherche conserve les identités et l’ordre des titres originaux, compatibles avec le tri SQLite, séparément des libellés enrichis. Une traduction TMDB ne réordonne plus les cartes et ne fait pas disparaître une correspondance déjà trouvée par le fournisseur, par exemple sur un alias. Les contenus compilés restent filtrés localement. Un collateur partagé évite de reconstruire les options de comparaison pour chaque titre local.

Le focus des trois dernières rangées, le défilement approchant la fin et les petites pages déclenchent la continuation. Les squelettes et le statut texte restent visibles pendant la pagination. Les collections utilisent également la continuation automatique et conservent uniquement une action Réessayer en cas d’erreur.

Les lectures de générations locales passent avant les sources historiques réseau et ne rejoignent pas leur file HTTP. La vérification native de planification est mutualisée trente secondes par extension ; changements de configuration, publication et actualisation explicite l’invalident. Une consultation de chaque page ne répète donc plus l’ensemble des opérations de planification.

Une erreur de transport des métadonnées n’est plus mémorisée comme une absence définitive de correspondance pour tous les titres restants. Les seules œuvres admises peuvent utiliser temporairement leur image source, avec une temporisation de trente secondes avant une nouvelle tentative. Les véritables réponses sans correspondance conservent leur cache normal.

Les tests couvrent l’admission sur un catalogue de 700 titres, l’append sans annulation, la priorité aux lignes visibles, la stabilité des références, la pagination complète de 1 708 titres locaux sans réseau et le maintien des résultats après traduction. Cela ne constitue pas une mesure de fluidité sur TV physique. Aucun contrat du plugin ni fichier de catalogue n’est modifié par cette optimisation de présentation.
