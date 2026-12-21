DÉMONIAK MUSIC V30 — SCAN AUDIO AUTOMATIQUE + V20 + PROJET ANDROID

CE QUE CONTIENT CE ZIP
- site/ : version web installable (PWA), prête à publier sur GitHub Pages.
- app/ : projet Android Studio qui embarque le lecteur dans une WebView.
- .github/workflows/deploy-pages.yml : publication automatique du site.
- .github/workflows/build-apk.yml : compilation de l’APK Android.

NOUVEAUTÉ V18 — COMMANDES MÉDIA
- Intégration de l’API Media Session lorsque le navigateur ou WebView la prend en charge.
- Affichage du titre, de l’artiste, de l’album et de la pochette dans les contrôles média système.
- Commandes lecture/pause, titre précédent/suivant et déplacement dans le morceau depuis les contrôles compatibles (écran verrouillé, notification média, casque).
- Mise à jour de l’état de lecture et de la position du morceau.
- Fonctionnement progressif : si la plateforme ne propose pas Media Session, le lecteur garde ses commandes habituelles.

PUBLIER LE SITE POUR TON TÉLÉPHONE
1. Crée un dépôt GitHub et envoie tout le contenu de ce ZIP à sa racine.
2. Dans Settings > Pages, règle la source sur « GitHub Actions ».
3. Ouvre l’onglet Actions et autorise les workflows si GitHub le demande.
4. Lance « Publish DÉMONIAK MUSIC website » (ou pousse un commit sur main/master).
5. À la fin, récupère l’adresse publiée dans le workflow ou dans Settings > Pages.
6. Ouvre cette adresse dans Chrome sur Android, puis menu ⋮ > Ajouter à l’écran d’accueil / Installer l’application.

Le site garde son interface en cache après le premier chargement. Les morceaux ajoutés sont stockés localement dans IndexedDB sur cet appareil. Les fichiers audio ne sont pas envoyés sur Internet. La bibliothèque n’est pas synchronisée entre plusieurs appareils : garde une copie de tes fichiers audio.

IMPORTANT
- La première visite et l’installation nécessitent une connexion Internet.
- La lecture des morceaux déjà importés et l’interface peuvent fonctionner hors connexion après chargement/cache.
- Les commandes écran verrouillé dépendent du support Media Session du navigateur / WebView et des réglages Android. Elles ne peuvent pas être garanties sur tous les appareils.
- Le navigateur peut imposer des limites de stockage et de lecture en arrière-plan.
- Ne désinstalle pas / n’efface pas les données du navigateur si tu veux conserver la bibliothèque locale.

COMPILER L’APK ANDROID
1. Ouvre le dépôt GitHub puis Actions.
2. Lance « Build DÉMONIAK MUSIC APK ».
3. Télécharge l’artefact DEMONIAK-MUSIC-APK quand le workflow est terminé.
4. Décompresse l’artefact et installe app-debug.apk sur Android.

VERSION 1.18 — ajout de Media Session pour exposer les métadonnées et les commandes de lecture aux contrôles système compatibles. Paramètres V17 conservés.


NOUVEAUTÉ V20 — REPRISE DE LECTURE
- Mémorise le dernier morceau écouté et sa position, sur cet appareil.
- Au prochain lancement, retrouve ce morceau au même endroit, en pause pour éviter un démarrage inattendu.
- Sauvegarde la position pendant la lecture, à la pause, au changement de titre et lorsque l’application passe en arrière-plan.
- La reprise fonctionne avec les fichiers conservés dans la bibliothèque locale IndexedDB.

NOUVEAUTÉ V19 — AUDIO
- Égaliseur graphique 10 bandes (31 Hz à 16 kHz), réglable individuellement.
- Préréglages : Normal, Bass Boost, Rock, Pop, Électronique, Voix et Classique.
- Sound Boost réglable de 0 à +200 %, avec compression dynamique pour contenir les pics.
- Réglages mémorisés localement et appliqués à la lecture via Web Audio.
- Le volume général reste indépendant. Le traitement Web Audio s'active au démarrage de la lecture dans les navigateurs compatibles.

VERSION 1.20 — reprise de lecture, égaliseur 10 bandes et amplification audio.


V20 — Reprise de lecture : DÉMONIAK MUSIC mémorise le dernier morceau écouté et sa position. À la prochaine ouverture, la lecture revient sur ce titre au même endroit (sans démarrer automatiquement). La position est également sauvegardée lors d'une pause, d'un changement de morceau et lorsque l'application passe en arrière-plan.


NOUVEAUTÉ V23 — SCAN AUDIO AUTOMATIQUE (APPLICATION ANDROID)
- Au premier lancement, l'application demande l'autorisation Android d'accéder aux fichiers audio.
- Android MediaStore détecte les morceaux présents dans le stockage partagé du téléphone.
- Le scan se relance au retour dans l'application et via le bouton « Scan automatique ».
- Les nouveaux morceaux sont ajoutés sans doublons ; les références MediaStore sont conservées sans recopier les fichiers audio.
- Le site PWA, dans Chrome, ne peut pas explorer tout le stockage du téléphone : il conserve le choix manuel d'un dossier ou de fichiers, selon les possibilités du navigateur.
- Les fichiers audio ne sont ni téléversés ni envoyés sur Internet.

VERSION 1.21 — scan automatique natif Android via MediaStore et autorisation READ_MEDIA_AUDIO.


V23 — Refonte de l’interface : navigation basse fixe, mini-lecteur persistant et lecteur plein écran, style application Android inspiré des lecteurs musicaux modernes.

NOUVEAUTÉ V28 — ÉDITION DES TAGS DU FICHIER MP3 ORIGINAL (ANDROID)
- Depuis la bibliothèque détectée par le scan Android, le bouton Modifier le morceau permet d'écrire le titre, l'artiste et l'album dans les tags ID3 du MP3 original.
- Une pochette sélectionnée est intégrée au tag APIC. Si aucune nouvelle pochette n'est choisie, la pochette ID3 existante est conservée.
- Sur Android 11 et versions ultérieures, Android affiche une demande système d'autorisation d'écriture avant le remplacement.
- Avant l'écriture, une sauvegarde binaire du MP3 original est créée dans le stockage privé de l'application (dossier files/audio-backups).
- Cette première implémentation est limitée aux MP3 référencés par le scan Android. Les fichiers importés manuellement dans le navigateur et les formats FLAC/M4A/WAV ne sont pas réécrits.
- La PWA/web ne peut pas écraser arbitrairement un fichier audio : elle ne propose donc pas cette fonction d'écriture directe.
- Les tags sont réécrits en ID3v2.4. Les données audio MPEG sont conservées sans réencodage.

VERSION ANDROID 1.24 — DÉMONIAK MUSIC V28.


NOUVEAUTÉ V28 — TOP 10
- Classement des 10 morceaux les plus écoutés par mois ou par année.
- Historique local des démarrages de lecture, conservé sur l’appareil.
- Nombre d’écoutes par morceau et accès direct à la lecture depuis le classement.


NOUVEAUTÉ V29 — DÉMONIAK REWARDS
- Système de rangs démoniaques : Novice, Initié, Disciple, Chasseur d’âmes, Démon, Seigneur infernal, Archidémon et Légende des abysses.
- XP gagnée à chaque nouvelle écoute et succès donnant des bonus.
- Succès pour les écoutes, la découverte de morceaux, les favoris et les playlists.
- Récompenses cosmétiques : thèmes Or maudit et Sang infernal débloqués par la progression.
- Progression enregistrée localement et séparément de la bibliothèque musicale.
- Onglet Succès dédié.


NOUVEAUTÉ V30 — DÉMONIAK REWARDS ÉTENDU
- Ajout des rangs Démon supérieur, Prince des ténèbres, Empereur du chaos et Divinité sonore.
- Ajout des succès de répétition : 5, 10 et 20 écoutes consécutives du même morceau.
- Succès supplémentaires pour 50 et 100 morceaux différents.
- Affichage de la série actuelle sur le profil Rewards.
- La série augmente à chaque nouveau démarrage comptabilisé du même titre ; changer de morceau la remet à 1 pour le nouveau titre. Une pause/reprise ne compte pas comme une nouvelle écoute.
- Progression et historique antérieurs conservés.
