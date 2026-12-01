# ADR 0002 — Dashboard Metro et sélection par la profondeur

Date : 1 décembre 2026. Statut : retenu à la demande explicite de l’utilisateur.

Évolution ultérieure du même jour : la sélection par profondeur décrite ici a été remplacée, à la demande de l’utilisateur et sur référence Xbox One, par un cadre blanc fixe sans zoom ni tilt. Le comportement actuel et les transitions sont décrits dans `docs/DESIGN_SYSTEM.md`.

## Contexte

Le premier dashboard était jugé trop éloigné de Metro : fond bleu illustré, footer envahissant, sélection par cadre et animations insuffisamment proches des références Windows Phone / Xbox 360.

## Options

Conserver la composition initiale et ajuster seulement ses couleurs ; ou reprendre le shell, la composition des tuiles et le comportement de focus ensemble.

## Décision

Reprendre ces trois domaines. Le shell devient anthracite uni, sans footer ni bandeau technique. Le dashboard utilise de grands aplats Metro, une grille asymétrique et des labels intégrés aux tuiles. Le focus est indiqué par le grossissement, la remontée, l’inclinaison et la profondeur, sans contour. Ajouter les entrées successives par charnière avec `MetroStagger` et retirer les fondus de page.

## Justification et conséquences

Ces changements rendent le langage Metro présent dans l’interaction et la composition. Le focus demeure natif et les contrats de plugins sont conservés. Les transformations ne changent pas les dimensions de layout. Les états réduits restent visibles instantanément. Les tuiles surélevées doivent être vérifiées sur les grilles virtualisées pour éviter les découpes et chevauchements gênants.

La demande utilisateur autorise cette évolution de l’identité visuelle. Aucune ressource, police ou marque propriétaire Microsoft n’est copiée dans le projet.
