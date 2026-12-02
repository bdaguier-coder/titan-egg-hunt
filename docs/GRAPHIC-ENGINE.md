# Titan Egg Hunt 3.2 — Graphic Engine

## Référence 3.1

Le commit `813674ee27d385261871da6fa4329a687f33c386` correspond à la page d’accueil et au service worker relevés sur GitHub Pages avant intervention. Le premier relevé a porté sur le rendu, les matériaux et les limites de visibilité.

| Point audité | Version 3.1 | Version 3.2 |
|---|---|---|
| Résolution interne | DPR plafonné entre 1 et 1,7 selon le profil et l’appareil. Sur Android en mode léger, ×0,75. | Cinq profils. Ultra suit la densité native jusqu’aux limites WebGL. Résolution native, 80 %, 65 % ou dynamique sélectionnables. |
| Adaptation | Réduction par paliers de 16 % puis arrêt à un plancher. Les ombres étaient coupées au premier ajustement. | Paliers de 0,075 avec temporisation distincte à la baisse et à la remontée. Cibles de 30 i/s sur tactile et 60 i/s sur ordinateur. |
| Anticrénelage | MSAA à la création du contexte hors Android et secours. Filtrage anisotrope ×4. | MSAA demandé hors mode léger au démarrage, selon les capacités du navigateur. Anisotropie de ×2 à la limite du GPU selon le profil. Mipmaps pour les textures. |
| Soleil et ombres | Soleil chaud, ciel procédural, ombres de 1 024 ou 2 048 px centrées sur le joueur. | Soleil et ciel orientés ensemble, contraste et brume graduelle, carte de 1 024 à 4 096 px selon le profil et le GPU. Ombres de contact instanciées autour des bâtiments proches. |
| Matériaux | Cinq surfaces Poly Haven, dont les normales pour le décor statique. Atlas couleur partagé pour les maisons et le mobilier. | Atlas normal et atlas rugosité/occlusion partagés entre les maisons, les portes et les intérieurs. Rugosité et occlusion des pavés. Terre locale aux vergers, aux cultures et sur certains accotements. |
| Architecture | Huit familles instanciées avec trois niveaux de détail. Distance des maisons autour de 145 à 235 m au niveau de la rue. | Les 1 029 implantations et leurs volumes de jeu sont conservés. Appuis de fenêtre, linteaux, soubassements et supports de corniche sur le niveau proche. Distance de 156 à 460 m pour les groupes de maisons, étendue en hauteur. |
| Mémoire | Atlas couleur 2 048 px, réduit à 1 024 px en mode léger. Normales simples exclues du mode léger. | Atlas couleur et relief à 1 024 px en Standard, 2 048 px en Haute définition et Ultra. Économie retire les cartes de relief. Les atlas sont réutilisés pour tous les bâtiments. |
| Appareils mobiles | Profil léger Android et lancement hors connexion après installation. | Le mode automatique démarre avec un budget de pixels réduit sur mobile. `?safe=1` conserve le secours. Les mesures sur Android physique restent à effectuer. |

Les profils règlent chaque poste indépendamment. Les graphismes sont accessibles depuis le menu principal et la pause. La sélection est locale à l’appareil. Les choix explicites de résolution, d’ombres, de textures, de distance et d’atmosphère s’appliquent en plus du profil. Le bouton de rétablissement efface ces choix. Le mode [diagnostic](https://bdaguier-coder.github.io/titan-egg-hunt/?diagnostics=1) affiche les dimensions du framebuffer, son coefficient, les images par seconde, les triangles, les appels de rendu, le nombre de textures et le profil. Le rendu à deux vues additionne les compteurs des deux caméras.

## Ressources et coût de rendu

Les WebP ajoutés sont locaux et compressés pour le transfert. Le GPU décompresse leurs pixels. À titre d’ordre de grandeur, une texture RGBA8 de 2 048² avec mipmaps représente environ 21,3 Mio. Les trois atlas peuvent donc représenter environ 64 Mio en Haute définition si tous sont au format RGBA8. Les deux atlas utilisés en Standard occupent environ 10,7 Mio à 1 024². Ces calculs excluent les modèles, les autres textures et les cibles de rendu. Le compteur Three.js donne un nombre de textures et le navigateur n’expose pas la VRAM réellement utilisée.

Les bâtiments gardent leurs lots d’instances et leurs trois niveaux de détail. Le terrain conserve ses tuiles proches et distantes. Les groupes hors champ sont filtrés avant d’alimenter les lots, et les contacts et les intérieurs n’ajoutent d’instances qu’à proximité. Les textures de relief sont chargées à la demande, partagées et libérées du GPU en Économie. Les collisions, le réseau et la simulation gardent leurs données séparées. Voir [les ressources et licences](ASSETS.md).

| Option étudiée | Choix 3.2 |
|---|---|
| HDRI et PMREM | Les matériaux principaux sont mats et la direction du soleil est déjà alignée sur le ciel. La lumière hémisphérique et le ciel calculé couvrent la scène sans téléchargement d’un panorama ni cible PMREM. Un HDRI serait pertinent pour une refonte axée sur les surfaces réfléchissantes. |
| KTX2 et Basis | Pertinent pour réduire la VRAM des atlas et leurs transferts. Le gain dépend du format de transcodage pris en charge par le GPU. Le WebP garde le chemin WebGL et hors ligne le plus simple pour cette livraison. Un essai KTX2 doit mesurer la VRAM, les temps de décodage et la qualité des normales sur Android. |
| Compression GLB | Les personnages ont déjà des modèles partagés et des niveaux de détail. Changer les données des GLB pourrait modifier les squelettes et animations concernés par le périmètre strict. Les GLB livrés en 3.1 restent inchangés. |
| Chargement par zones | Le plan et les collisions sont entièrement disponibles pour les deux joueurs. Le rendu utilise le découpage existant et sélectionne les quartiers visibles. Les chargements différés concernent les cartes de relief. |

Références techniques Three.js [PMREMGenerator](https://threejs.org/docs/pages/PMREMGenerator.html), [KTX2Loader](https://threejs.org/docs/pages/KTX2Loader.html) et [GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html).


## Comparaisons avant/après

À gauche, la 3.1. À droite, la 3.2. Les deux images de chaque paire partagent la position, la visée, le champ de vision et la résolution de rendu. Le test fige la scène pour obtenir des angles reproductibles. Le portrait au grappin représente un instant de traction avec le câble et l’équipement visibles.

### Place du marché

![Place du marché — 3.1 à gauche, 3.2 à droite](graphics/marche.webp)

### Rue médiévale

![Rue médiévale — 3.1 à gauche, 3.2 à droite](graphics/rue.webp)

### Intérieur d’une maison

![Intérieur d’une maison — 3.1 à gauche, 3.2 à droite](graphics/interieur.webp)

### Vue depuis la muraille

![Vue depuis la muraille — 3.1 à gauche, 3.2 à droite](graphics/muraille.webp)

### Vue aérienne au grappin

![Vue aérienne au grappin — 3.1 à gauche, 3.2 à droite](graphics/grappin.webp)

### Titan dans une rue

![Titan dans une rue — 3.1 à gauche, 3.2 à droite](graphics/titan.webp)

## Mesures comparables

Chromium headless 151 et SwiftShader sur le même environnement. Fenêtre de 960 × 540 px, framebuffer de 768 × 432 px, profil Haute définition et cartes d’ombres ramenées à 1 024 px dans les deux versions. La médiane couvre huit intervalles entre rafraîchissements après la capture. Le nombre de textures est cumulatif pour une session et dépend des vues déjà parcourues. Les temps caractérisent le rendu logiciel de ces vues figées. Les objectifs de 30 i/s sur tablette et 60 i/s sur ordinateur demandent des mesures en jeu sur les appareils physiques.

| Vue | ms / image 3.1 → 3.2 | Appels 3.1 → 3.2 | Triangles 3.1 → 3.2 | Textures 3.1 → 3.2 |
|---|---:|---:|---:|---:|
| Place du marché | 608,4 → 633,3 | 103 → 107 | 88 879 → 90 585 | 16 → 23 |
| Rue médiévale | 666,7 → 774,9 | 113 → 117 | 80 225 → 86 543 | 16 → 23 |
| Intérieur d’une maison | 333,4 → 633,4 | 116 → 122 | 76 848 → 83 068 | 17 → 23 |
| Vue depuis la muraille | 416,7 → 666,6 | 190 → 171 | 133 870 → 127 180 | 18 → 23 |
| Vue aérienne au grappin | 400,0 → 575,0 | 164 → 168 | 126 088 → 129 982 | 46 → 51 |
| Titan dans une rue | 250,0 → 274,9 | 85 → 83 | 120 374 → 127 364 | 65 → 70 |

### Reproduire et vérifier

```sh
git worktree add --detach ../titan-baseline 813674e
CHROME_BIN=/chemin/vers/chromium python3 tools/check_graphics.py ../titan-baseline /tmp/titan-31 --shadows
CHROME_BIN=/chemin/vers/chromium python3 tools/check_graphics.py . /tmp/titan-32 --shadows
npm test
python3 tools/verify_assets.py
CHROME_BIN=/chemin/vers/chromium python3 tools/check_living_city.py
```

Les 45 tests Node ont réussi. L’essai Chromium a couvert les 2 058 entrées, les escaliers des remparts, les commandes tactiles, les poursuites et la saisie des habitants, les dégâts et collisions, les deux modes multijoueurs en réseau local et le lancement installé hors connexion. Le passage 3.1 → 3.2 a installé le nouveau cache, retiré l’ancien et rouvert le jeu. Les réglages graphiques et la résolution du panneau diagnostic ont aussi été vérifiés en pause et après rechargement.

[Relevés bruts des six vues](graphics/mesures.json).
