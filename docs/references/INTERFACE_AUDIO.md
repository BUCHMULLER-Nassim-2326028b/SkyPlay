# Sons d’interface fournis par l’utilisateur

Les sept MP3 ont été copiés sans conversion depuis les fichiers indiqués par l’utilisateur dans Downloads. Les originaux sont conservés. Les ressources embarquées sont dans `apps/tv/android/app/src/main/res/raw/`.

| Fichier fourni | Ressource Android | Utilisation | SHA-256 |
| --- | --- | --- | --- |
| 08. Page Left.mp3 | ui_page_left.mp3 | Catégorie suivante à droite, contenu glissant à gauche | 3abbffdc7e37c010586e95c811b0818383f1546d52a1bdf5a13a339f6b4f1c1c |
| 09. Page Right.mp3 | ui_page_right.mp3 | Catégorie précédente à gauche, contenu glissant à droite | 247556098704b48ad6438c255043ebb96839e59ccfe34c315bd41ae4506a2b1a |
| 10. Select A.mp3 | ui_select.mp3 | Boutons, filtres, ouverture du panneau, saisie | c268eb4d4ee267cbb24cfde06488c8ca6e7543770552b7b537de682b5be1038c |
| 14. Back.mp3 | ui_back.mp3 | Retour et fermeture du panneau | 044bcfea8aea044eabe6075bb172d915d89170eed1ef817051e7e74fa83b420f |
| 04. Welcome.mp3 | ui_welcome.mp3 | Première apparition animée | 05dc920fc10c394bb50837a152ff63bfa5063eea99a8fc873b3182a6df1e6186 |
| 12. Select B.mp3 | ui_move.mp3 | Déplacement réel du focus au D-pad | 9a6d83fb9530c7d1384c1dad2b396a559937292811f37a8e6f8aa911480fa0d1 |
| 19. Select (Xbox One).mp3 | ui_tile_select.mp3 | Validation d’une tuile | 6cff1321664dcd850a5275840c7f39083e5e5fef78b644a9c10229f3be3f6712 |

Les empreintes des copies et des originaux ont été comparées après copie. Aucun téléchargement, chemin Downloads ou accès au stockage utilisateur n’est nécessaire à l’exécution.

L’utilisateur a volontairement remplacé `ui_move.mp3` par son extrait de 22 ms (3 133 octets). Ce fichier est conservé sans traitement audio ; son empreinte actuelle est vérifiée dans la validation. Les fichiers de slide modifiés séparément sont également conservés ; les empreintes historiques ci-dessus ne décrivent plus ces trois copies actuelles.

Cet extrait MP3 ne contient que deux trames décodées par ffprobe. L’[extracteur MP3 AOSP](https://android.googlesource.com/platform/frameworks/av/+/master/media/module/extractors/mp3/MP3Extractor.cpp) cherche une trame suivie de trois successeurs valides dans `Resync` ; ce format très court risque donc d’être rejeté au chargement natif. SoundPool charge désormais `ui_move_pcm.wav`, copie PCM 16 bits stéréo 44,1 kHz du même extrait. Aucun gain, fondu, silence ajouté ni changement de découpe. Les échantillons WAV ont été comparés octet par octet au décodage PCM du MP3 utilisateur. Son MP3 demeure la source éditable ; après une nouvelle modification, régénérer la copie avec `ffmpeg -i ui_move.mp3 -map_metadata -1 -c:a pcm_s16le ui_move_pcm.wav` depuis le répertoire raw.

Le déclenchement natif du déplacement écoute désormais le changement global de focus associé à une intention D-pad, plutôt que de comparer deux lectures immédiates dans `dispatchKeyEvent`. Aucun son n’est demandé au démarrage, aux limites sans déplacement ou lors d’une restauration sans intention D-pad. Les changements de catégorie gardent leur son de page dédié.
