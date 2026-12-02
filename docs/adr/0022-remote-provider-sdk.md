# ADR 0022 — Contrat des fournisseurs réseau

Statut : accepté, 2 décembre 2026.

Les fournisseurs réels utilisent un contrat 0.2 distinct des démonstrations 0.1. Les champs inconnus ne reçoivent pas de valeurs fictives ; le catalogue et les épisodes sont paginés, les fiches et les sources sont chargées à la demande. Les réponses sont validées à la frontière du gestionnaire.

`RemoteProviderManager` offre un cycle de vie sérialisé, un signal d’annulation par appel, un délai borné et un contrôle de génération après désactivation. Le client HTTP coopératif permet seulement les domaines HTTPS exacts déclarés et refuse les redirections. Les plugins restent dans le processus : aucune sandbox, isolation CPU ou garantie contre un fournisseur contournant ce client n’est revendiquée.

Cette livraison rend les opérations du SDK utilisables sans serveur intermédiaire. L’écran Extensions permet de parcourir le catalogue paginé d’un fournisseur installé et de demander ses sources. Cette interface n’intègre pas encore ces titres aux collections TV principales et ne valide pas la lecture sur appareil ; le portage Anime-Sama et son intégration complète restent des travaux applicatifs distincts. Les démonstrations existantes conservent leurs contrats et leurs données.
