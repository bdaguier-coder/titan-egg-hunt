# TITAN EGG HUNT

Aventure 3D originale en vue extérieure ou subjective, conçue pour tablette en paysage. Projet indépendant de ChatGPT Sites. Aucun backend, aucune API payante, aucune inscription, aucun achat intégré. Le code est modulaire et toutes les ressources du jeu sont locales.

**[Jouer à Titan Egg Hunt](https://bdaguier-coder.github.io/titan-egg-hunt/)**

## Jouer

Le harnais est dans une maison du Vieux-Marché. Un indicateur donne la direction et la distance. Prends-le avec le bouton à proximité ou B. Le réservoir autorise 30 accroches réussies. Ramasser une bonbonne dans une maison le remplit à 30.

En paysage, déplace l’exploratrice avec le joystick. Touche le point où tu veux accrocher le câble. Un glissement oriente la caméra. Le bouton **Grappin** tire au centre du viseur. En vol, le joystick infléchit la trajectoire, un nouveau tir change l’accroche et **Sauter** libère le câble. La portée est de 54 mètres. **Gaz / Course** ou Maj active la propulsion et permet d’atteindre 45 m/s en vol.

Les Titans courent s’ils te voient. Les portes en bois s’ouvrent à ton approche. Les escaliers de certaines maisons débouchent sur un étage et un balcon. Pour vaincre un Titan, arrive derrière lui, accroche son dos et attends que le bouton **Épée** apparaisse à la nuque. Il faut déclencher la frappe avant qu’il te décroche. De face, il peut te saisir pendant l’approche.

Touche **POV** à côté du plein écran pour voir à hauteur des yeux. Le même bouton rétablit la vue derrière l’exploratrice, y compris pendant un trajet au grappin. Le choix est mémorisé sur l’appareil.

**Plein écran** est disponible à l’accueil, en partie et dans la pause. Au clavier, déplace-toi avec ZQSD, WASD ou les flèches. R dégaine ou rengaine les deux lames, E tire le grappin, F utilise l’épée à la nuque, Espace saute ou décroche, Maj active la course. P ou Échap met le jeu en pause.

Les parties durent dix minutes et proposent 36 œufs : 22 classiques à 10 points, 8 rares à 25, 4 dorés à 50 et 2 légendaires à 100. Total maximal : 820. Les emplacements changent parmi les rues et les toits. Les scores restent dans le navigateur et sur l’appareil utilisés.

La ville s’étend sur 278 mètres de côté, soit environ cinq fois la surface jouable de la 1.2. Ses cinq quartiers comptent 207 maisons, dont 100 avec un étage accessible et 144 avec balcon. Les 36 œufs de chaque chasse se répartissent entre rues, cours, maisons, étages, balcons, toits, tours et remparts.

Dix Titans de 3 à 15 mètres ont chacun une morphologie, une allure et une vitesse de poursuite. Selon le profil, ils accélèrent jusqu’à 8,2 à 12 m/s. L’exploratrice sprinte à 6,4 m/s. Une poursuite peut se terminer dans un refuge ou dans la main du Titan. Pendant la capture, il serre les doigts, soulève l’exploratrice et la porte à sa bouche. Le réglage **Capture intense**, activé par défaut, ajoute du sang stylisé et renforce le son de l’impact. **Caméra stable** atténue les secousses et le roulis en vol.


## Jouer à deux

**Jouer à deux → À deux sur cet écran** partage la ville en deux vues. À gauche, on joue l’exploratrice. À droite, le second joystick déplace le Titan et **Attraper** tente une saisie. Sur ordinateur, le Titan utilise les flèches et Entrée, et l’humain ZQSD ou WASD. Les maisons protègent l’humain. Le Titan gagne en le capturant. L’humain gagne à la fin des dix minutes ou en neutralisant le Titan.

Sur deux appareils reliés au même Wi-Fi, l’un crée une partie dans le rôle de son choix. Il partage le lien d’invitation. Son partenaire l’ouvre et lui envoie la réponse. On peut aussi coller l’invitation dans **Rejoindre**. Le créateur la colle et valide. La connexion WebRTC passe directement entre les deux appareils et dépend des règles du réseau local. En option pour un hôte local, `python3 tools/serve_lan.py` sert le même jeu et un relais de salon par code sur le port 8765. Les deux joueurs ouvrent l’adresse locale du serveur. Aucun relais payant.

## Lancement Android

L’icône lance `launch.html`. Le lanceur vérifie la mise à jour et ouvre le jeu en mode léger sur Android. Ce mode charge quatre Titans en solo et réduit le coût des ombres. Après une première préparation complète en ligne, le démarrage fonctionne aussi hors connexion. Le rendu 3D nécessite WebGL 2.

## Publication sur GitHub Pages

Le code du jeu se trouve sur la branche `main`. GitHub Pages sert la racine de la branche `gh-pages`. Pour publier une mise à jour, valider le jeu sur `main`, puis avancer `gh-pages` jusqu’au commit validé. Le fichier `.nojekyll` permet de servir les fichiers statiques directement.

## Développement

Node 20+ pour les tests logiques, Python 3 pour un serveur statique ou les scripts de préparation. Le jeu publié ne nécessite ni Node, ni Python, ni installation chez les joueuses.

```sh
python3 -m http.server 8765
node --test tests/*.test.js
python3 tools/build_offline.py
```

Ne pas ouvrir `index.html` directement depuis le système de fichiers : les modules et modèles se chargent via HTTP/HTTPS. Le service worker est désactivé sur localhost en développement, sauf avec `?offline`.

## Tablette

Sur iPad, ouvrir le jeu dans Safari et choisir **Partager → Sur l’écran d’accueil**. Sur Android, ouvrir le menu de Chrome et choisir **Installer l’application** ou **Ajouter à l’écran d’accueil**. L’application se lance en mode autonome ; l’orientation et le plein écran restent soumis aux règles du navigateur. Laisser la première préparation hors ligne se terminer avec une connexion active avant d’essayer en mode avion.

## Documents

`docs/ARCHITECTURE.md` décrit les modules et les évolutions. `docs/ASSETS.md` documente les ressources et leurs licences. Les essais de la version 2.0, les mesures et les conditions matérielles figurent dans `docs/TESTS.md`. La direction artistique et les références visuelles figurent dans `docs/ART_DIRECTION.md`.
