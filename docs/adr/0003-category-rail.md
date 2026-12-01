# ADR 0003 ? Rail de cat?gories et grille commune

Statut : accept?, 1 d?cembre 2026.

Les dimensions ind?pendantes des sous-groupes du dashboard d?salignaient les tuiles. Les raccourcis d?clenchaient aussi des rotations sans distinction de destination. La s?lection des cat?gories n?cessitait une validation et ne formait pas un parcours continu.

Le dashboard adopte une grille d?clarative de 8 ? 3 modules carr?s, de 141 unit?s, avec 8 unit?s de goutti?re. Les grandes tuiles occupent des spans entiers ; aucun sous-groupe ne red?finit sa propre taille. La g?om?trie est ind?pendante du domaine m?dia et ses placements sont test?s contre les chevauchements, d?bordements et trous.

La barre devient une seule cible native. Les fl?ches changent la cat?gorie et le bord du contenu prolonge ce rail. Chaque cat?gorie garde sa position en session. Le contr?leur de gestes prot?ge les arriv?es aux bords et les r?p?titions ; Android conserve le calcul spatial interne. La rotation d?pend de la destination `detail`, tandis que les cat?gories et outils utilisent un slide. Les Live Tiles gardent leur progression pendant une suspension.

Le rail reste fini. La persistance disque et la mesure de fluidit? sur TV physique restent hors de cette r?vision.
