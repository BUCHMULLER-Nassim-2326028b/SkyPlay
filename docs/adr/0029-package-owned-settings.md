# 0029 — Réglages déclarés par les extensions

## Décision

Les reglages propres aux paquets se trouvent dans le volet de detail du gestionnaire Sources et extensions existant, ainsi que dans celui du gestionnaire de ZIP. Selectionner un service, puis Parametres ouvre son formulaire dans le meme volet ; Retour restaure le bouton. Il n’existe plus de listes paralleles de fournisseurs dans les parametres generaux. Ces derniers ne gardent que les defauts du catalogue et un acces au gestionnaire.


Les paquets API 1 peuvent déclarer `settings`, un tableau de sections contenant des champs boolean, select ou credential. Le SDK et l'installateur natif bornent et valident la déclaration ; les identifiants sont propres au paquet, les valeurs select appartiennent aux options déclarées. Le rendu ne connaît aucun nom de fournisseur. Cette première version autorise un seul credential Bearer par paquet ; les champs texte généraux, chemins locaux et connexions SMB ne sont pas encore implémentés.

Les préférences non secrètes sont enregistrées atomiquement dans l'espace d'état privé de l'extension. Elles survivent à la désactivation et à la mise à jour. Le runtime expose `skyplay.settings.get(id)` ; les secrets restent dans Android Keystore et hors du JavaScript. Les anciens paquets sans formulaire restent compatibles ; une déclaration de credentials sans formulaire conserve une commande générique de configuration.

La révision de configuration est dérivée des valeurs enregistrées et transmise dans la liste des extensions. Modifier une option invalide les réponses en mémoire et utilise un nouveau namespace de cache de métadonnées et une nouvelle session de catalogue. Un changement de langue ne réutilise donc pas les fiches françaises en anglais ; l'option Anime-Sama Autres ne conserve pas les anciens curseurs.

## Organisation des métadonnées

La fiche TMDB contient les champs du paquet (jeton, langue, définition des affiches), le choix de fournisseur par défaut et la vérification de connexion. La fiche de chaque service vidéo contient une section hôte Organisation du catalogue : Source uniquement, Compléter, Préférer ou Hériter.

Cette politique est un réglage SkyPlay lié à l'identifiant de la source, pas un champ technique spécifique à Anime-Sama. Les valeurs globales du catalogue restent des défauts de présentation. Le modèle pourra être étendu aux instances de sources locales ou réseau, mais cette livraison n'ajoute pas leur lecture ni leurs protocoles d'authentification.

Les formulaires gardent le focus natif TV, le Retour local, le retour au champ après saisie du jeton et le retour à l'extension choisie dans la liste. La saisie secrète reste le clavier TV SkyPlay avec collage physique explicite. Aucun code de rendu arbitraire n'est fourni par les paquets ; leur runtime programmable existant n'est pas présenté comme une sandbox.
