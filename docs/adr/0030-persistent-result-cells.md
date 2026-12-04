# 0030 — Cellules persistantes et contenu différé

La recherche et les collections conservent une FlatList montée, un viewport mesuré et des clés de cellules liées à leur emplacement. `ResultTile` conserve son conteneur MetroTile lorsque son contenu passe de `null` à une œuvre réelle. Les identifiants de focus restent ceux des œuvres ; un squelette n'est ni focalisable ni activable et ne fabrique pas de données média.

Les dimensions de l'affiche et du texte sont identiques pendant le chargement. Les squelettes sont statiques pour éviter une animation JS par cellule sur TV. La recherche admet huit emplacements initiaux ; les collections en admettent six. Une pagination en cours ajoute des emplacements sans supprimer les résultats existants. La restauration du défilement attend les résultats, pas la géométrie des placeholders.

La session distingue désormais `loaded` de `loading`. La présence théorique d'un curseur ne suffit plus à afficher une commande de pagination avant la première réponse. Les premiers fragments de recherche vides peuvent être poursuivis automatiquement trois fois au maximum ; les erreurs offrent Réessayer. Ce mécanisme reste borné et ne parcourt pas le catalogue entier.

Les callbacks des cellules sont stables. Le rendu des métadonnées conserve les objets de présentation inchangés afin qu'une affiche enrichie ne provoque pas un nouveau rendu de toutes les autres tuiles. Les résultats, le clavier et la requête restent indépendants de l'admission des images et de la file réseau existantes.

Les tests vérifient l'identité des conteneurs pendant le remplacement des squelettes, l'absence d'action sans contenu, le maintien de la liste pendant la pagination et les états de chargement/erreur. Cela ne remplace pas un profilage de performances sur TV.

La recherche ne propose plus de bouton Charger des resultats : l’approche du bas, le focus de la derniere rangee ou une petite page initiale non vide declenchent la suite. Les etats de requete et un verrou de demande evitent les appels simultanes. Un statut texte fixe indique le chargement initial et celui des resultats suivants ; les erreurs conservent uniquement Reessayer.
