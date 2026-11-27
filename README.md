# TITAN EGG HUNT

Aventure 3D originale à la troisième personne, conçue pour tablette en paysage. Projet indépendant de ChatGPT Sites. Aucun backend, aucune API payante, aucune inscription, aucun achat intégré. Le code est modulaire et toutes les ressources du jeu sont locales.

**[Jouer à Titan Egg Hunt](https://bdaguier-coder.github.io/titan-egg-hunt/)**

## Jouer

En paysage, déplace l’exploratrice avec le joystick. Touche le point où tu veux accrocher le câble. Un glissement oriente la caméra. Le bouton **Grappin** tire au centre du viseur. En vol, le joystick infléchit la trajectoire, un nouveau tir change l’accroche et **Sauter** libère le câble. La portée est de 54 mètres.

Les Titans courent s’ils te voient. Les deux portes de chaque maison mènent à une pièce où tu peux te mettre à l’abri. Pour vaincre un Titan, arrive derrière lui, accroche son dos et attends que le bouton **Épée** apparaisse à la nuque. Il faut déclencher la frappe avant qu’il te décroche. De face, il peut te saisir pendant l’approche.

Touche **POV** à côté du plein écran pour voir à hauteur des yeux. Le même bouton rétablit la vue derrière l’exploratrice, y compris pendant un trajet au grappin. Le choix est mémorisé sur l’appareil.

**Plein écran** est disponible à l’accueil, en partie et dans la pause. Au clavier, déplace-toi avec ZQSD, WASD ou les flèches. E tire le grappin, F utilise l’épée à la nuque, Espace saute ou décroche, Maj active la course. P ou Échap met le jeu en pause.

Les parties durent 180 secondes et proposent 36 œufs : 22 classiques à 10 points, 8 rares à 25, 4 dorés à 50 et 2 légendaires à 100. Total maximal : 820. Les emplacements changent parmi les rues et les toits. Les scores restent dans le navigateur et sur l’appareil utilisés.

La ville comprend vingt maisons à colombages détaillées, un marché, une fontaine, des cours, une enceinte et ses tours. Les deux exploratrices utilisent des maillages humains articulés, habillés et animés. Les quatre géants de 5,8 à 14,5 m dérivent d’un même humain CC0, avec des déformations originales du visage et du corps, et des différences de tête, peau et cheveux. La scène de capture utilise une approche du bras, une saisie et un mouvement vers le visage ; elle coupe au noir avant toute dévoration. Aucun sang.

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

`docs/ARCHITECTURE.md` décrit les modules et les évolutions. `docs/ASSETS.md` documente les ressources et leurs licences. Vingt-six tests automatisés passent. Des parties ont été lancées dans un navigateur 3D, dont une victoire à 180 secondes, des captures et un essai sans serveur disponible. Les performances matérielles restent à mesurer sur tablette.

`docs/TESTS.md` distingue les tests exécutés des vérifications encore nécessaires. `docs/ART_DIRECTION.md` contient la direction artistique et la provenance de l’illustration.
