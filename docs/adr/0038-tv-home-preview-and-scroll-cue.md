# 0038 — Aperçu TV limité à l’accueil et indice de défilement

Statut : accepté.

## Contexte

L’aperçu de la dernière chaîne avait été étendu à l’accueil, aux chaînes et au guide. La lecture en arrière-plan sur ces trois vues n’était pas souhaitée. Sur l’accueil, la vidéo trop claire concurrençait le texte et la composition occupait trop de hauteur avec un bouton de reprise trop large. Le bord inférieur ne signalait pas clairement que d’autres rails étaient disponibles.

## Décision

Monter l’aperçu Media3 uniquement lorsque la vue TV est « À la une » et qu’une dernière chaîne existe. Quitter cette vue démonte l’aperçu ; les vues Chaînes et Guide TV restent sur le fond anthracite et ne lisent pas le flux en arrière-plan.

Assombrir le flux et son image de secours par un voile noir local, derrière le contenu React. Garder les libellés sans fond global, resserrer les espacements, ancrer les informations de reprise vers le bas, employer une commande compacte et limiter la taille des logos dans les cartes. Le début du rail « À la une » apparaît au bord inférieur avec un fondu discret, sans texte d’invite.

Le focus pilote le défilement de l’accueil : le focus des rangées centre leur section verticalement et l’élément choisi horizontalement. Les ScrollView TVHome ne défilent pas indépendamment du focus.

## Conséquences

Le flux n’est audible que sur l’accueil TV. Retourner depuis Chaînes ou Guide vers « À la une » relance l’aperçu si une dernière chaîne est mémorisée. Le focus natif reste sur la commande de reprise ; le fondu inférieur ne capte pas les événements de la télécommande. Le rendu, le contraste et le focus doivent être vérifiés sur un appareil Android TV.
