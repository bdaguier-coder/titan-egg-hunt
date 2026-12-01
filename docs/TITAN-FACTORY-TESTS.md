# Vérification de Titan Factory

**Décision de publication.** La branche de travail contient le jeu intégré et le laboratoire. Une prévisualisation a été préparée dans un sous-répertoire distinct. Les performances GPU d’une tablette physique et la parité visuelle avec un jeu commercial restent à établir.

## Résultats

| Contrôle | Résultat observé |
|---|---|
| Tests Node du jeu | 36 réussis sur 36 |
| Ville | 1 029 bâtiments et 2 058 passages de porte vérifiés. Quatre escaliers de rempart atteignent 41,025 m. |
| Interactions | Ramassage tactile et lancer d’une poule, suivi d’un éclaireur et attaque au câble vérifiés. |
| Multijoueur | Les deux modes ont relié deux clients Chromium via le serveur de test local. L’alignement des œufs et les états de partie sont vérifiés par le script du dépôt. |
| Hors connexion | Le point d’entrée installé a démarré une partie solo avec le réseau désactivé. |
| Captures | 12 parcours simulés, six contextes imposés en vue subjective puis extérieure. Tous ont conservé des positions finies et atteint l’état de défaite. Cette vérification appelle le sélecteur de variante directement après la saisie. Elle ne démontre pas que chaque configuration de toit ou de bâtiment permet une prise en situation de jeu. |
| GLB autonomes | Dix exports vérifiés, chacun avec squelette, textures incorporées, morph targets et 82 clips. Fichiers d’environ 6,4 à 6,7 Mo décimaux. |
| Rendus | Dix planches, dix portraits, étude comparative de rue, comparaison avant/après et boucle de marche animée. |
| Banque livrée | 12 clips du rig initial, 67 adaptations KayKit et 3 cycles CMU. Seul un sous-ensemble intervient automatiquement en partie. |
| Ressources statiques | 100 entrées dans le manifeste hors connexion. Banque de mouvements de 608 508 octets. |

## Performance

Mesure réalisée sous Chromium Linux headless, rendu logiciel SwiftShader et entrée tactile émulée, fenêtre de 960 × 600. Chaque session a démarré une partie par le bouton Jouer. Le script écarte les 1,2 premières secondes et mesure 40 intervalles de rendu dans la ville. Le jeu conserve sa résolution dynamique. Le comparatif utilise le commit `51f982e` puis la version Factory. La population et le comportement de la scène varient entre les passages.

| Scène | Titans chargés | Images/s moyennes | Temps médian par image | Ratio de rendu en fin de mesure |
|---|---:|---:|---:|---:|
| Initial, mode allégé | 4 | 6,82 | 133,3 ms | 0,63 |
| Factory, mode allégé | 4 | 7,06 | 133,3 ms | 0,63 |
| Initial, mode complet | 10 | 5,70 | 200,0 ms | 0,504 |
| Factory, mode complet | 10 | 5,03 | 199,9 ms | 0,48 |

L’objectif de 30 images/s en ville reste ouvert. Ce test court emploie le processeur pour le rendu. Il ne permet pas de prédire une fréquence sur la tablette Android de Sarah, un iPad ou un autre appareil. Les cheveux fins, la continuité d’appui au sol sur les fortes pentes, les doigts contre le corps de la victime, le comportement en partie longue et les salons Internet entre appareils physiques requièrent encore des essais.

## Reproduction

```sh
npm test
python tools/verify_assets.py
python tools/check_living_city.py
python tools/check_factory_capture.py
python tools/review_factory.py
python tools/compare_factory.py
python tools/export_factory.py /tmp/titan-factory-modeles
CHROME_BIN=/chemin/vers/chromium python tools/benchmark_factory.py /chemin/vers/version-initiale .
```

[Comparaison](factory/comparaison.webp) · [Marche animée](factory/marche.webp) · [Rues](factory/rues.webp) · [Études par personnage, fabrication et licences](TITAN-FACTORY.md)
