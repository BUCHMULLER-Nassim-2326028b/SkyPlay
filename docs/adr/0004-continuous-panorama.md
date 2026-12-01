# ADR 0004 ? Panorama continu et propri?taire unique du focus

Statut : accept?, 1 d?cembre 2026.

Les changements imm?diats de route, les pr?f?rences natives, plusieurs guides autofocus et les restaurations diff?r?es pouvaient demander des s?lections concurrentes. Les liens de bord vers la tuile elle-m?me et les mesures r?p?t?es aggravaient les d?placements inattendus.

Les hubs utilisent une piste native unique avec trois pages au maximum. Seule la page stabilis?e est interactive ; les pages voisines restent des aper?us issus des donn?es actives. Les passages sont s?rialis?s et la derni?re demande remplace la pr?c?dente en attente. Le shell restaure le focus une seule fois apr?s stabilisation ; les callbacks interrompus et les mesures d?anciens n?uds sont ignor?s. Les liens de bord visent de vraies cibles natives d?di?es. Les calculs et notifications sont regroup?s et les ?critures natives d?dupliqu?es.

La tuile profil est retir?e. La composition conserve une grille compl?te de 7 ? 3 cases, sans r?server sa colonne. Jost reste embarqu?e. La rotation est r?serv?e aux fiches.

Le chemin Hermes est configur? explicitement pour le monorepo afin de produire un APK release avec bytecode. Une compilation valide ne mesure pas la fluidit? sur TV physique.
