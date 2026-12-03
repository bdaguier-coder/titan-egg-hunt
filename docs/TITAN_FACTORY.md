# Titan Egg Hunt 3.3 — Titan Factory

Les chiffres ci-dessous décrivent la version 3.3. La population et les limites de rendu actuelles figurent dans [Titan Invasion Engine](TITAN_INVASION.md).

## Fabrication

Le catalogue éditable se trouve dans `tools/titan_factory/titans.json`. Chaque entrée porte un identifiant stable, un nom, une taille en mètres, une vitesse de chasse en mètres par seconde, une description, une coiffure, des couleurs et des mesures anatomiques. `mass`, `jaw`, `nose`, `cheeks`, `eyes`, `ear`, `lips` et `asymmetry` varient autour de zéro. `muscle` et `age` vont de 0 à 1. `width`, `depth`, `legs`, `arms` et `skull` sont des facteurs centrés sur 1. `shoulders` et `stoop` expriment des déplacements dans les unités du modèle anatomique, avant passage à la taille du Titan. `surface` sélectionne des variations de peau déterministes et `roughness` règle la rugosité PBR.

Les trois prototypes sont Le Bélier (11,8 m), La Cigogne (14,6 m) et Le Galet (5,2 m). Pour essayer une configuration, utiliser une sortie dédiée avec `--prototypes --output /tmp/titan-prototypes`. La génération de production prend les vingt et une entrées, dans l’ordre du catalogue.

```sh
npm install
python3 -m pip install numpy scipy Pillow
python3 tools/build_titan_factory.py
python3 tools/build_offline.py
python3 tools/verify_assets.py
npm test
```

Le GLB partagé est un export Blender et MakeHuman déjà disponible dans le dépôt. Blender 4.3.2 a été repéré dans l’environnement de développement initial. L’exécutable MakeHuman, l’extension MPFB locale et `gltfpack` n’y étaient pas installés. L’étape de fabrication 3.3 exploite les morphes et sources CC0 existants avec Python et Meshoptimizer, sans exécuter Blender. L’application continue à charger le GLB de base avec le GLTFLoader de Three.js.

Le programme aligne la topologie de référence sur les cibles MakeHuman, additionne leurs corrections, déforme corps et articulations, et prépare des volumes de collision proportionnels. Le catalogue produit décrit les os, les coiffures, les poses de visage et les plages binaires. Le fichier partagé contient les index des LOD 1 à 3, des attributs de coiffure et les déplacements des poses. Chaque personnage a un fichier gzip où seuls ses déplacements quantifiés sont enregistrés. La résolution est de 0,1 mm dans le modèle de référence. Three.js reconstruit les géométries avec les poids d’ossature, les UV et les matériaux partagés. La nuque et le rayon de déplacement suivent le profil, de même que les volumes touchés par le grappin.

La galerie utilise le moteur du jeu avec éclairage d’étude, rotation et zoom. Le mode comparaison affiche les deux silhouettes à hauteur normalisée et indique leur taille en jeu. La sélection des expressions permet de manipuler neutralité, curiosité, détection, agressivité, surprise et impact. Le visage animé et les dents sont visibles de près et les niveaux éloignés gardent la géométrie de silhouette.

## Jeu et performances

Le moteur active quatre Titans en mode de secours ou sur appareil mobile à faible mémoire, sept sur mobile lorsque la mémoire le permet et dix sur ordinateur. Le catalogue a vingt et une entrées. L’hôte transmet une graine à ses invités pour générer la même composition. La caméra élimine le rendu hors champ et la logique des Titans continue de fonctionner. L’ancien état 3.2 est conservé dans l’historique Git. Le cache PWA contient le catalogue et les modèles, et ouvre aussi la page de galerie hors connexion après son installation.

Les mesures Chromium/SwiftShader et les captures du moteur sont regroupées dans [l’état 3.2](factory/avant/) et [l’état 3.3](factory/apres/). Les mesures incluent le temps de préparation, le tas JavaScript, les textures, les géométries, les appels de rendu et les triangles. Ce sont des mesures de rendu logiciel dans un navigateur. Le tas JavaScript exclut la mémoire graphique. Les budgets ne constituent pas une mesure sur tablette physique.

```sh
python3 -m pip install playwright
python3 -m playwright install chromium
python3 tools/check_titan_factory.py --output /tmp/titan-factory
python3 tools/check_living_city.py
```

La vérification navigateur couvre les quatre LOD et les cinq poses actives et le retour au neutre, les pieds en mouvement, la course, la portée de la main, le grappin et l’ouverture de la bouche. Elle parcourt toutes les entrées de la galerie. Le scénario urbain existant vérifie la poursuite, la saisie, les refuges, les dégâts et le déplacement hors caméra, les deux modes locaux à deux navigateurs et le démarrage hors connexion du jeu et de la galerie.

## Résultats de la validation

| Mesure dans Chromium avec SwiftShader | 3.2 | 3.3 |
|---|---:|---:|
| Premier menu prêt, un échantillon à froid par version | 5,91 s | 2,19 s |
| Durée médiane dʼimage, six cadrages | 967 ms | 983 ms |
| Tas JavaScript médian, six cadrages | 100,1 Mo | 105,3 Mo |
| Triangles médians, scène entière | 115 018 | 113 417 |

Les trois prototypes comptent entre 36 340 et 38 588 triangles au LOD 0 et entre 1 560 et 1 829 au LOD 3. Les 45 tests Node ont réussi. L’essai navigateur a vérifié les deux modes locaux à deux joueurs, le lancement PWA et l’accès hors connexion à la galerie. Les 21 fiches ont été sélectionnées dans la galerie pendant le test.

## Réemploi

Le lecteur GLB, la combinaison des cibles, le calcul du squelette, la quantification et la simplification sont réutilisables. Pour produire des habitants équipés, la prochaine étape est de déclarer les pièces de vêtement et de remplacer le contrat anatomique propre au GLB du Titan ainsi que ses volumes de combat. Les sources et licences figurent dans [ASSETS.md](ASSETS.md).
