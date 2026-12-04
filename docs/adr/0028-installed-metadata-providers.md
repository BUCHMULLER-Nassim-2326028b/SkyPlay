# 0028 — Fournisseurs de métadonnées installables

## Décision

TMDB est une extension ZIP optionnelle de catégorie `metadata`. Son implémentation ne figure pas dans le bundle de l'application. Le SDK API 1 ajoute `MetadataAddonEntrypoint.metadata(identity)` et `metadataGenres()`, avec réponses validées côté hôte. D'autres fournisseurs utilisent les mêmes contrats ; aucun identifiant TMDB n'est nécessaire dans les écrans, le cache ou le transport natif.

SkyPlay possède les politiques de fusion et le stockage. Le mode global et les exceptions par service offrent Source uniquement, Compléter et Préférer. Les champs titres, images, résumés et genres se règlent séparément. Compléter préserve les valeurs textuelles existantes ; les genres activés proviennent du fournisseur de métadonnées ; Préférer remplace les champs autorisés non vides. Les informations de lecture et les identifiants source restent inchangés. Désactiver le fournisseur ou l'enrichissement rétablit les données source sans supprimer les favoris ni le cache.

## Exécution et authentification

L'extension s'exécute dans le runtime Rhino existant, dans un processus distinct partageant l'UID Android : ce n'est pas une sandbox. Un worker d'enrichissement distinct évite de bloquer les requêtes catalogue et les résolutions de lecteurs. Les annulations passent par les identifiants de requête existants.

Le manifeste peut annoncer `credentials: {type: 'bearer', domain}`. Le domaine doit figurer dans les permissions réseau. Le jeton est saisi dans un panneau SkyPlay avec clavier TV et capture physique, puis transmis au stockage natif, chiffré par AES-GCM avec Android Keystore et associé à l'identifiant de l'extension et au domaine. Il n'est jamais fourni au JavaScript. Le transport joint Authorization uniquement au domaine déclaré, avec redirections refusées. Changer ce domaine impose une nouvelle configuration. Cette version ne propose que les jetons Bearer.

Le manifeste porte aussi l'attribution et un logo PNG facultatif dans `resources/`. À propos affiche ces informations depuis l'extension installée. Les données et images TMDB ne sont pas couvertes par la licence MIT du code de l'extension ; voir ses conditions officielles.

## Cache et périmètre

SQLite conserve jusqu'à 5 000 entrées : fournisseur/version + identifiant stable de l’oeuvre source. Les correspondances positives expirent à 30 jours, les absences à un jour et les genres à sept jours. Un seul job par fournisseur s'exécute à la fois, après affichage du catalogue. Les erreurs ne deviennent pas des correspondances négatives ; l'enrichissement du lot s'arrête sur erreur.

Le matching TMDB accepte un unique titre normalisé compatible avec le type et l'année connue. Il ne choisit pas arbitrairement entre des homonymes. La correspondance des saisons/épisodes, les corrections manuelles et un index exhaustif du catalogue ne sont pas implémentés ici. Les saisons, langues et liens demeurent ceux du service.

L'enrichissement couvre les pages chargées à la demande. Les filtres TMDB s'appliquent localement aux œuvres reconnues de ces pages ; ils ne sont pas envoyés comme genres Anime-Sama. La pagination demeure accessible même lorsqu'une page ne contient aucun résultat. L'interface précise que ces résultats ne sont pas encore exhaustifs. Il n'y a pas de balayage intégral au démarrage.

La correspondance canonique est partagee entre menus par fournisseur de metadonnees et identifiant source ; les valeurs derivees de type, titre et annee ne creent plus une seconde identite. Un type source peut etre corrige par TMDB pour un titre normalise exact et distinctif d’au moins dix caracteres, sans candidat concurrent et sans annee contradictoire. Le type confirme et l’affiche sont reutilises ensemble dans tous les menus ; les identifiants de lecture restent ceux du service. Le namespace de cache identity-v2 evite de reutiliser les anciennes reponses liees au type.
