# ADR 0025 — Gestion des extensions et services à la télécommande

Statut : accepté, 3 décembre 2026.

Le panneau de détails plaçait tous les domaines avant ses commandes. Trente domaines dépassaient la hauteur de la scène et rendaient Activer inaccessible. Le panneau ne constituait pas une zone de défilement utilisable au D-pad.

Extensions et Services utilisent maintenant une composition commune : liste bornée à gauche, nom et état à droite, puis commandes d'activation, catalogue et désinstallation. Les commandes précèdent toujours les permissions. Ces dernières occupent une zone séparée, avec six domaines au maximum et une commande Suivants cyclique. Consulter une nouvelle page de domaines ne déplace ni ne remonte les actions. Aucun faux lien ou domaine individuel n'est ajouté au parcours de focus.

Le focus d'une ligne met à jour son inspecteur sans exiger OK et défile explicitement la liste pour garder la ligne visible. Un import revient à Activer ; la commande existe aussi lors de l'entrée sur une extension déjà installée. Les activations restent explicites et la désactivation ne supprime pas les favoris. Les opérations sont protégées contre les doubles validations ; les résultats obsolètes et ceux reçus après démontage sont ignorés.

Le gestionnaire Extensions se limite aux paquets et dépôts. Son ancien navigateur de catalogue et de sources est supprimé. Ouvrir le catalogue passe par la route commune du service, avec ses fiches et mémoires existantes.

Le groupe Services vidéo du rail utilise une grille de quatre colonnes à deux rangées visibles et une liste bornée pour les services supplémentaires. Les services existants précèdent Ajouter. Une carte active ouvre son catalogue ; une carte désactivée ouvre sa gestion pour l'activer. Ajouter mène directement à l'installateur. Les composants de focus et de son natifs existants sont conservés ; aucun nouveau code Kotlin ni APK n'est nécessaire à ce changement React.

La validation automatique couvre trente domaines, l'accès à Activer, la pagination des permissions, la redirection vers le catalogue et les parcours de retour. Les mesures et mouvements réels du focus sur une télévision restent à vérifier sur appareil ; aucun aperçu ni installation n'est exécuté pour cette refonte.
