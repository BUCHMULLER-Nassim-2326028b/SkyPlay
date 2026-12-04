# TMDB — extension de métadonnées SkyPlay

Extension installable API 1, catégorie Métadonnées, code MIT. Elle enrichit les œuvres disponibles dans les services vidéo ; elle n'ajoute ni catalogue vidéo propre ni liens de lecture.

## Construire et installer

```powershell
node scripts/build-tmdb-addon.cjs
python scripts/package_addon.py artifacts/addons/tmdb artifacts/addons/tmdb.zip
```

Reconstruire l'application pour les nouvelles méthodes natives. Importer `artifacts/addons/tmdb.zip` dans Extensions, puis ouvrir Paramètres > Métadonnées, sélectionner TMDB et configurer son jeton **API Read Access Token**. Le jeton se crée depuis les [paramètres API du compte TMDB](https://www.themoviedb.org/settings/api). Aucune clé partagée n'est incluse dans le ZIP ou le dépôt.

Activer l'enrichissement, choisir Compléter ou Préférer, puis les champs autorisés. Paramètres > Par service permet notamment de remettre Anime-Sama en Source uniquement sans désactiver TMDB pour les autres services. La connexion peut être vérifiée depuis les paramètres. Désactiver ou désinstaller l'extension arrête son utilisation.

Le jeton reste chiffré sur l'appareil et n'entre jamais dans le code de l'extension. Seul `api.themoviedb.org` est autorisé pour les requêtes. Les images validées utilisent le CDN `image.tmdb.org` via le chargeur d'images de SkyPlay. Le matching refuse les homonymes ambigus, les types incompatibles et les années contradictoires. Les correspondances et les échecs de recherche sont mémorisés ; les erreurs réseau ne le sont pas.

Le cache des métadonnées ne remplace pas un index complet : les genres concernent les pages déjà chargées et reconnues. Les épisodes et leurs versions ne sont pas remappés vers la numérotation TMDB. Aucun test en ligne authentifié n'est revendiqué sans jeton réel.

## API et attribution

- [Recherche multi](https://developer.themoviedb.org/reference/search-multi)
- [Films](https://developer.themoviedb.org/reference/movie-details) et [séries](https://developer.themoviedb.org/reference/tv-series-details)
- [Conditions d'accès et attribution](https://developer.themoviedb.org/docs/faq)

This product uses the TMDB API but is not endorsed or certified by TMDB.

Le logo officiel `blue_short` est téléchargé depuis TMDB, conservé en SVG puis rendu en PNG sans changement de couleurs ou de proportions. Source : https://www.themoviedb.org/assets/2/v4/logos/v2/blue_short-8e7b30f73a4020692ccca9c88bafe5dcb6f8a62a4c6bc55cd9ba82bb2cd95f6c.svg . Les données, marques et images TMDB conservent leurs conditions propres.

## Matching 0.1.1

Les titres sont normalises (casse, accents, ponctuation), puis compares par distance de Damerau-Levenshtein bornee : deux modifications maximum pour les titres longs, une pour les autres, score minimum 0,9. Les titres tres courts restent stricts. Les marqueurs de suites chiffres et romains doivent correspondre ; type et annee connue restent contraignants. Un candidat approximatif doit distancer le second de 0,08. Une seule recherche raccourcie est admise si la recherche initiale ne renvoie aucun resultat. Cette version utilise un nouveau namespace de cache : reimporter tmdb.zip sans vider tous les caches.

## Configuration 0.2.0

Reimporter le ZIP et reconstruire l’application pour les reglages declaratifs. Parametres > Extensions > TMDB contient maintenant le jeton, la langue, la definition des affiches, le choix par defaut et les credits fournis par ce paquet. Langue et taille sont lues via skyplay.settings ; leur revision isole le cache. Les valeurs francais/500 restent les defauts sur un ancien hote.

## Coherence 0.2.1

Les reglages s’ouvrent dans le volet de detail du gestionnaire existant. Le matching peut corriger un type source incorrect uniquement pour un titre exact et distinctif, sans ambiguite ni contradiction d’annee. SkyPlay partage ensuite la correspondance par ID source entre menus (cache identity-v2), au lieu de refaire un matching pour chaque type de page. Reimporter ce ZIP et mettre a jour l’application.
