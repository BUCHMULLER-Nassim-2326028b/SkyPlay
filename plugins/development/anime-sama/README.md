# Anime-Sama pour le SDK SkyPlay 0.2

Fournisseur TypeScript autonome : requêtes directes depuis l’appareil vers `https://anime-sama.to`, sans Python, serveur intermédiaire, navigateur embarqué ou exécution de scripts distants. Le package utilise uniquement le SDK public.

```typescript
import {AnimeSamaPlugin} from '@skyplay/anime-sama-plugin';
import {RemoteProviderManager} from '@skyplay/plugin-manager';

const manager = new RemoteProviderManager();
const provider = new AnimeSamaPlugin();
manager.register(provider);
await manager.setEnabled(provider.manifest.id, true);
const signal = new AbortController().signal;
const page = await manager.catalog(provider.manifest.id, signal);
const results = await manager.search(provider.manifest.id, signal, 'frieren');
```

## Pris en charge

- Catalogue et recherche paginés à partir de `catalogue/fragment.php`, sans charger tout le catalogue.
- Exclusion des cartes exclusivement scans/webtoons ; identifiants issus des chemins du fournisseur.
- Fiches : titre et synopsis ; conservation de l’affiche et du type lorsque le titre a été découvert dans le catalogue. Les dates, durées et genres absents restent inconnus.
- Saisons VOSTFR numérotées découvertes dans la fiche et épisodes paginés par 100. Les grands épisodes ne nécessitent aucune évaluation de JavaScript.
- Validation, annulation et désactivation par `RemoteProviderManager`. Cache de métadonnées en mémoire limité à 300 titres, vidé à la désactivation.

## Limites actuelles

Les listes intégrées aux pages utilisent des références `lien:<id>`. Le plugin lit `epsJeton`, interroge `/api/lien.php` avec le Referer de la page, puis extrait les flux avec les résolveurs Ansembed/Movembed, Vidmoly, SmoothPre et variantes explicitement autorisées, SendVid et Embed4me. Les scripts P.A.C.K. sont décodés par substitution de texte bornée, jamais exécutés. Les domaines inconnus et redirections non autorisées sont refusés ; un lecteur cassé n’empêche pas de tester les autres. Aucun embed HTML n’est renvoyé comme une source vidéo.

La résolution conserve le Referer nécessaire au futur lecteur. Une extraction d’URL ne garantit pas la disponibilité du flux ; le contrôle de santé MP4/HLS de l’API Python n’est pas porté. Sibnet, les protections demandant un navigateur ou une authentification, les variantes VF, films/OAV à chemins spéciaux et le changement automatique de domaine ne sont pas implémentés. Le dernier essai en ligne du parcours de résolution a reçu HTTP 403 ; aucune lecture réelle n’est revendiquée.

Le package est enregistré comme workspace npm, utilisable par le gestionnaire 0.2. Les écrans TV et le gestionnaire d’extensions actuels n’exposent pas encore ces fournisseurs réels : ce package n’apparaît pas encore dans la liste des services. Aucun accès réseau automatique n’est ajouté au lancement de l’application.

## Vérification

Les tests hors ligne utilisent des fragments synthétiques couvrant filtrage, pagination, identifiants malformés et refus d’expressions exécutables. Une vérification locale supplémentaire utilise les réponses publiques enregistrées dans `artifacts/anime-sama/` : catalogue, recherche Naruto et saison 1 de Frieren (28 épisodes), observés le 2 décembre 2026. Ces réponses locales ne sont pas des fixtures importées par l’application.

## Référence et licence

Projet de référence : [TMCooper/AnimeSamaApi](https://github.com/TMCooper/AnimeSamaApi), GPL-3.0. Ce fournisseur est une implémentation TypeScript adaptée au HTML observé du domaine `.to`, et non un processus Flask embarqué. Le texte GPL est conservé dans `LICENSE`. Les métadonnées et images distantes appartiennent à leurs titulaires respectifs.
