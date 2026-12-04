# SkyPlay IPTV

Moteur TV integre a l application, dans `packages/iptv`. Aucune extension ni ZIP a installer.

La gestion est dans **Parametres > Television > Mes listes**. Cette page affiche toujours IPTV.org comme source publique integree, puis les playlists M3U/M3U8 et comptes Xtream personnels enregistres ; ajouter une source personnelle est facultatif. Pour M3U, le guide XMLTV est aussi facultatif. Plusieurs comptes peuvent etre conserves, modifies et supprimes ; la barre de sources de l espace TV permet de les selectionner directement. Le volet natif du lecteur permet aussi de choisir la liste avant de parcourir ses groupes et chaines.

Le code source est transforme automatiquement par `scripts/build-iptv-runtime.cjs` lors du preBuild Android. Le moteur est embarque dans les assets de l APK et travaille hors du thread UI sur le worker natif existant. Il ne fait pas partie du registre des extensions installees.

M3U : variantes par identifiant de chaine, groupes de playlist, HLS et MPEG-TS, HTTP/HTTPS, en-tetes de lecture, pagination locale. Xtream : authentification, categories live, chaines demandees par categorie et EPG court par chaine ; aucune recuperation VOD ou radio. La liste complete des categories ne declenche pas le telechargement de toutes leurs chaines.

Les comptes sont conserves avec AES-GCM et une cle Android Keystore. Le cache HTTP TV et le dernier direct sont chiffres aussi. Les origines HTTP/HTTPS personnelles sont autorisees par les adresses de serveur/playlist/XMLTV saisies ; les extensions ne recoivent aucun acces aux comptes personnels. Les autres transports conservent leurs restrictions HTTPS. Les profils precedemment stockes sous l ancien identifiant sont copies sans suppression.

Le cache reste borne ; les reponses perimees ne remplacent pas une selection plus recente. Les programmes absents restent absents. Aucune capture de video ni recommandation personnalisee n est inventee. Les comptes reellement authentifies et la navigation TV finale restent a valider sur appareil.
