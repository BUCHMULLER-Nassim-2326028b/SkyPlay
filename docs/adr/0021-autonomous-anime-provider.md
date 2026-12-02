# ADR 0021 — Fournisseur Anime-Sama autonome

Statut : proposition, intégration non implémentée.

Avancement au 2 décembre 2026 : le package autonome `@skyplay/anime-sama-plugin` implémente le catalogue paginé, la recherche, les fiches et les épisodes VOSTFR numérotés avec le gestionnaire 0.2. Le format réel `.to` a été observé et testé. La résolution des lecteurs actuels et le raccordement des écrans restent incomplets ; cette proposition ne constitue pas une intégration TV terminée.

La chaîne de résolution du dépôt a ensuite été portée : jeton de page, API de liens et résolveurs statiques des principaux lecteurs avec décodage de texte borné. Les accès restent limités aux domaines explicites, les erreurs passent au lecteur suivant et un embed n’est jamais présenté comme un MP4. Le test réseau retourne actuellement 403 ; le portage des lecteurs existe mais leur fonctionnement réel et le raccordement TV restent à vérifier.

L’utilisateur souhaite un fournisseur intégré à SkyPlay, exécuté sur la TV sans serveur intermédiaire. Le dépôt de référence AnimeSamaApi est une application Python/Flask sous GPL-3.0 ; il ne peut pas être chargé directement par le SDK TypeScript. Tout portage de son code doit conserver les obligations de sa licence et son attribution.

Le contrat actuel interdit le réseau et n’accepte que des œuvres de démonstration avec des champs obligatoires et des sources fictives. Avant d’enregistrer un fournisseur réel, il faut faire évoluer les contrats et écrans pour distinguer métadonnées inconnues, images distantes et sources réelles, ainsi que l’accès réseau, les annulations et la pagination. Les données réelles ne doivent pas être présentées comme des démonstrations. Une extraction de liens ne constitue pas un lecteur fonctionnel.

Le domaine demandé est `https://anime-sama.to`. La réponse HTTP réelle du catalogue et ses liens doivent être validés avant d’en déduire un parseur ; la disponibilité et l’identité du domaine peuvent évoluer. Les requêtes doivent rester bornées, annulables et limitées à des destinations explicitement autorisées, sans exécuter de JavaScript distant ni contourner DRM ou authentification.

Un fournisseur autonome partage le processus de SkyPlay : le manifeste de permissions n’est pas une sandbox. TMDB, envisagé pour l’enrichissement des métadonnées, est un service indépendant et ne doit pas servir à inventer la disponibilité d’un titre sur Anime-Sama.
