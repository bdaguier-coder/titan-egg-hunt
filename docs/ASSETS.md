# Ressources et licences

Toutes les ressources nécessaires à l’exécution sont intégrées. Les liens ci-dessous servent de références de provenance, jamais de CDN à l’exécution.

| Ressource | Auteur / source | Licence | Utilisation |
|---|---|---|---|
| Corps, squelette, yeux, dents, cheveux, vêtements et animations | Kasper Olesen, CharacterCreator ; ressources MakeHuman/MPFB | CC0-1.0 pour les exports `output/` | Sources GLB dans `assets/models`, trois GLB transformés par Blender |
| Pavés `cobblestone_floor_04` | Poly Haven | CC0-1.0 | Sol, couleur et normale 1K |
| Enduit `plastered_stone_wall` | Poly Haven | CC0-1.0 | Façades, couleur et normale 1K |
| Tuiles `clay_roof_tiles_02` | Poly Haven | CC0-1.0 | Toits, couleur et normale 1K |
| Bois `wood_planks_dirt` | Poly Haven | CC0-1.0 | Bois, couleur et normale 1K |
| Pierre `castle_brick_02_white` | Poly Haven | CC0-1.0 | Enceinte, tours, soubassements |
| Three.js r170, GLTFLoader, SkeletonUtils, BufferGeometryUtils | Three.js contributors | MIT | Copie locale, notice `vendor/LICENSE-three.txt` |
| Architecture, œufs, interface, blason, cape, équipement et effets | Créations originales pour ce projet | MIT pour le code, CC0 pour les ressources créées spécifiquement | Géométrie et textures générées dans le jeu |
| Illustration du menu | Création originale avec le générateur d’images intégré de ChatGPT | Contenu généré pour ce projet ; ne pas étiqueter comme une ressource CC0 tierce | `assets/images/title.webp` |
| Musique et sons | Synthèse originale programmée pour ce projet | MIT pour le code, CC0 pour la composition originale et ses sons synthétisés | Web Audio, pas d’échantillon ou d’enregistrement tiers |

Provenance des modèles : https://github.com/kblood/CharacterCreator

Licence explicite des exports CC0 : https://github.com/kblood/CharacterCreator/blob/master/LICENSE-NOTES.md ; copie conservée dans `docs/LICENSE-NOTES.md`. Cette licence est distincte de la licence GPL du code upstream. Seuls les exports CC0 ont été repris, pas son code d’exécution ou ses scripts.

Inventaire upstream conservé : `assets/models/asset_licenses.json`. Référence MakeHuman : https://raw.githubusercontent.com/makehumancommunity/makehuman/master/LICENSE.md.

Licence Poly Haven : https://polyhaven.com/license. Pages des cinq matériaux : https://polyhaven.com/a/cobblestone_floor_04 ; https://polyhaven.com/a/plastered_stone_wall ; https://polyhaven.com/a/clay_roof_tiles_02 ; https://polyhaven.com/a/wood_planks_dirt ; https://polyhaven.com/a/castle_brick_02_white.

Identité originale, sans logo, bande sonore, modèle extrait ou insignia officiel d’Attack on Titan. Le jeu est une création de fans non officielle inspirée de villes fortifiées et de géants humanoïdes.

## Ressources ajoutées en 2.0

`tools/build_giant_forms.py` reconstruit les dix visages et corps à partir des morphologies MakeHuman présentes dans les fichiers CC0. Les déplacements des sommets, y compris pour les dents, la langue, les yeux et les vêtements, sont quantifiés dans `giant-forms.png`. Le fichier JSON décrit les plages par matériau. Les mains de la vue subjective proviennent du corps articulé de l’exploratrice. Le fichier GLB du squelette et des animations reste partagé entre les géants.

`tools/build_town_atlas.py` compose les huit élévations de maisons et les surfaces de menuiserie à partir des matériaux locaux Poly Haven. L’atlas, le kit architectural, les objets de maison et l’équipement additionnel sont originaux. Les feuilles, le tissu de la cape, les ombres de contact et les projections sont générés pour le jeu. Aucun achat ni service d’assets à l’exécution.


## Graphic Engine 3.2

| Fichier local | Provenance | Licence | Transformation |
|---|---|---|---|
| `ground037-color.webp` | [ambientCG Ground 037](https://ambientcg.com/view?id=Ground037) | [CC0-1.0](https://docs.ambientcg.com/license/) | Couleur 1K redimensionnée à 768 px pour la terre et la mousse |
| `paving-surface.webp` | [Poly Haven cobblestone_floor_04](https://polyhaven.com/a/cobblestone_floor_04) | [CC0-1.0](https://polyhaven.com/license) | Occlusion et rugosité 1K regroupées dans les canaux rouge et vert à 768 px |
| `town-normal.webp` et `town-surface.webp` | Normales des cinq surfaces Poly Haven ci-dessus et dessins architecturaux du projet | CC0-1.0 | Atlas tangent, occlusion et rugosité générés par `tools/build_town_atlas.py` |
| Ciel, nuages, ombres de contact et détails géométriques | Génération originale dans le code du jeu | MIT pour le code | Calcul local au chargement ou au rendu |

## Titan Factory 3.3

| Ressource | Provenance | Licence |
|---|---|---|
| Corps, articulations, dents, langue, yeux, sourcils, paupières, cheveux et shorts | Exports CC0 de CharacterCreator et de la bibliothèque système de MakeHuman déjà présents dans le dépôt | CC0-1.0, détaillée dans [les notes de licence upstream](LICENSE-NOTES.md) |
| Déformations, textures de pores et variations de peau | Génération originale à partir de la configuration de Titan Factory et des exports précités | CC0-1.0 |
| Meshoptimizer | Arseny Kapoulkine et contributeurs, utilisé à la fabrication des index de LOD | MIT |
| Three.js | Dépendance locale existante dans `vendor/` | MIT |

La texture de couleur et la normale de la peau proviennent du GLB partagé. Les trois cartes de cheveux supplémentaires sont redimensionnées en WebP à partir des exports CC0 existants. L’animation de capture réutilise le squelette et la géométrie des modèles du projet.
