# 0036 — Accueil TV vertical à la une

Statut : accepté.

## Contexte

Le panorama horizontal mélangeait l’accueil, les bouquets et les chaînes sur des pages latérales. Sur un téléviseur, le grand espace vide sous la tuile principale masquait la découverte du contenu et la première chaîne n’était pas mise en avant avant une reprise de lecture.

## Décision

L’accueil TV devient une page verticale défilante : la dernière chaîne (sinon la première chaîne chargée) est présentée dans un en-tête éditorial transparent, aéré et compact, avec un logo réduit et un bouton de lecture distinct. Les chaînes et bouquets restent dans des rangées horizontales navigables au D-pad ; pays et guide sont des actions en bas de page. La miniature de programme n’est montrée que si le fournisseur l’a fournie. L’offset vertical est conservé dans la position TV.

Cette décision remplace uniquement la présentation de l’accueil décrite par l’ADR 0035. Le stockage chiffré, les comptes et le moteur intégré restent inchangés. L’aperçu en lecture, le sélecteur latéral et la hiérarchie du lecteur sont précisés par l’ADR 0037.

## Conséquences

La page utilise un `ScrollView` vertical avec des rangées horizontales à focus natif. L’écran de chaînes reste virtualisé et séparé ; les données fictives et les images synthétiques ne sont pas introduites.
