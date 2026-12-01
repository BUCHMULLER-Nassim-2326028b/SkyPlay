# ADR 0005 — Rail sans attente et sélection légère

Statut : accepté, 1 décembre 2026. Amende la politique de transition de l’ADR 0004.

L’utilisateur demande un rail perçu comme une seule surface. Attendre la fin de chaque animation et ajouter des gardes temporelles ralentissait les appuis successifs.

Chaque demande redirige donc immédiatement la piste depuis sa position courante, sans cooldown, file d’attente ni désactivation des tuiles de la page active. Les pages traversées sont retenues pendant le mouvement ; au repos, seules la page active et ses voisines restent montées. Les complétions interrompues ne restaurent pas une ancienne sélection.

La mémoire de chaque catégorie conserve la tuile, le filtre et le défilement. Le focus est restauré dès l’enregistrement des cibles natives. Une confirmation native de bord distingue l’arrivée sur la dernière tuile d’un appui supplémentaire pour prolonger le rail ; aucun délai artificiel n’est nécessaire.

La sélection conserve son cadre blanc et retrouve un grow de 1,5 % en 110 ms, avec un zIndex de 100. Les commandes et filtres n’ont pas de grow. Les réglages de réduction des animations restent respectés.

Le package ARM contient arm64-v8a et armeabi-v7a afin de couvrir les systèmes Android TV 64 et 32 bits. Les compilations et tests ne remplacent pas une mesure de fluidité sur TV physique.
