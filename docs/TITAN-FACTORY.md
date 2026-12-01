# Titan Factory

[Ouvrir le Character Lab](../character-lab.html) · [Comparaison du Titan de 3 m](factory/comparaison.webp) · [Marche avant/après](factory/marche.webp) · [Les dix silhouettes dans la cité](factory/rues.webp)

La branche `work/titan-factory` assemble les personnages à partir des mêmes sources que le jeu. Le laboratoire, le jeu et l’export GLB utilisent la même peau, les mêmes sommets et les mêmes articulations. Dans le laboratoire, sélectionner **Le Désarticulé**, puis **Visage**, **Concentration** et un éclairage rasant permet d’inspecter les yeux et les pommettes. La comparaison humaine place une exploratrice de 1,72 m à la même échelle.

## Diagnostic de la version initiale

Au commit `51f982e`, les dix géants partagent déjà un maillage anatomique MakeHuman, une peau texturée, une armature et douze animations. Le fichier PNG des formes code des déplacements XYZ. Le jeu y lit une silhouette pour chaque variante. Le premier plan de contrôle a montré un visage humain de proportions ordinaires et une silhouette dominée par le même short et la même coiffure. Les clips de patrouille s’enchaînaient à des vitesses liées à l’identifiant du géant, indépendamment de la distance parcourue.

L’audit de `src/actors.js` a révélé que le minimum de rugosité s’appliquait aussi aux yeux. Dans `src/capture.js`, la recherche de la position de la bouche employait les coordonnées d’un visage générique sur la géométrie déformée. Le mouvement des habitants saisis dans `src/citizens.js` suivait une interpolation vers une hauteur théorique. Le laboratoire reproduit ces conditions de départ depuis la révision Git pour pouvoir comparer les résultats.

## Fabrication

Python 3, Git, NumPy, SciPy et Pillow suffisent à construire le banc de mouvements, les dix peaux et l’atlas géométrique. Les contrôles visuels et l’export portable utilisent en plus Playwright Python et Chromium avec WebGL. Blender 4.3+ intervient uniquement si l’on reconstruit les trois GLB de base depuis les exports CharacterCreator du dépôt. Le fonctionnement du jeu et du studio utilise les fichiers distribués avec le site.

Depuis la racine du dépôt, cette commande reconstruit les assets partagés, les contrôles visuels, les GLB individuels et le cache PWA. La variable facultative `CHROME_BIN` indique le chemin du navigateur.

```sh
python tools/titan_factory.py --review --export /tmp/titan-factory-modeles
```

La première reconstruction des mouvements télécharge des sources publiques à des révisions épinglées. Les chemins `--kaykit` et `--cmu` acceptent des copies locales pour reconstruire sans réseau. Les sources CC0 du corps sont déjà présentes dans `assets/models/`. La comparaison avant/après nécessite le commit Git initial indiqué plus haut. La prévisualisation de fichiers existants se lance avec `python -m http.server 8000`, puis `/character-lab.html`.

| Élément | Implémentation |
|---|---|
| Profils | `factory/profiles.json` définit hauteur, vitesse, crâne, orbites, largeur, abdomen, membres, inclinaison, sourire, pigmentation et clips principaux. L’ordre correspond aux identifiants réseau existants. |
| Géométrie | `tools/build_giant_forms.py` transfère les morphologies CC0, ajuste le volume des membres et les vêtements, puis applique la même transformation faciale aux yeux, aux paupières, aux dents et à la langue. Les couches sont quantifiées dans un atlas RGB partagé. |
| Peaux | `tools/build_factory_skin.py` rastérise les coordonnées anatomiques sur les UV et compose dix JPEG de 768 px. La normale de peau et les textures secondaires restent partagées. Le cuir chevelu est peint sous des mèches attachées au squelette. |
| Corps et visage | `src/factory-face.js`, `factory-hair.js` et `factory-feet.js` règlent les matériaux, les clignements, le regard latéral, le sourire, la posture et les appuis proches. Le jeu oriente aussi la tête vers la cible. |
| Mouvements | `tools/build_factory_motion.py` et `factory_mocap.py` transfèrent les rotations entre poses de référence, prélèvent des cycles de foulée et quantifient les quaternions. L’animation de course CMU conserve une trajectoire verticale du bassin. |
| Préhension | `src/factory-grip.js` abaisse le bassin selon la hauteur de la cible, maintient les pieds, guide le poignet et ferme les doigts. Les six contextes modulent la trajectoire. Les PNJ suivent la main du porteur. Le jeu termine la capture du joueur par un fondu et un bruitage. |
| Mobile | Le jeu mutualise corps et clips, utilise les deux maillages de distance, espace les mises à jour distantes et ajuste la résolution en mode automatique. Le mode Android économique existant charge quatre profils. Les trois niveaux manuels restent accessibles. |
| Export | **Exporter le GLB** et `tools/export_factory.py` incorporent le squelette, les textures, les mèches, quatre morph targets et les 82 clips dans chaque fichier. La logique de décision, la caméra, l’IK et la mâchoire interactive résident dans le jeu. |

La chaîne inclut des réglages anatomiques spécialisés pour les dix profils. Créer un onzième personnage demande aussi d’ajouter sa ligne aux réglages de morphologie, de mèches et de vêtement, d’étendre le nombre chargé et de lui attribuer une trajectoire dans le jeu.

## Bibliothèque de mouvements et licences

| Source | Contenu utilisé | Droits et provenance |
|---|---|---|
| CharacterCreator, MakeHuman et MPFB | Géométrie, vêtements, textures sources, armature et douze clips préexistants | CC0 pour les exports utilisés. [Notice distribuée](LICENSE-NOTES.md) et [inventaire des sources](../assets/models/asset_licenses.json). |
| Kay Lousberg, KayKit Character Animations 1.1 | 67 clips retargetés pour le laboratoire. Déplacements, chutes, rétablissements, préhension, réactions et gestes. | CC0. [Notice de l’auteur](licenses/KayKit.txt) et [source épinglée](https://github.com/NoLimitNexus/game-models/tree/d188ebf93ceb3c4b95ba9bc6b1856cd1fd34915d/library/animations). |
| CMU Graphics Lab, conversion BVH par Bruce Hahne | Deux marches, prises 07_01 et 07_02, et une course, prise 09_01. Enregistrements humains, ramenés au squelette du jeu. | La CMU autorise copie, modification et redistribution. Données collectées avec le soutien NSF 0196217. [Conditions de la CMU](https://mocap.cs.cmu.edu/faqs.php) et [révision du miroir BVH](https://github.com/una-dinosauria/cmu-mocap/tree/09a07f54f3bbb58797325f009282d0b2048a2871). |
| Three.js r170 | Moteur existant et GLTFExporter chargé à la demande | MIT. [Notice](../vendor/LICENSE-three.txt). |
| Titan Factory | Profils, transformations, peaux dérivées des sources CC0, mèches et rendus du jeu | Code sous la licence du dépôt. Contributions graphiques originales sous CC0, conformément à la politique des assets du projet. Les prises CMU conservent leur notice. |

100STYLE a aussi été examiné. Le jeu distribue les trois prises CMU et les actions KayKit retenues. Aucun service d’IA, compte additionnel ou abonnement n’intervient durant la fabrication locale ou les parties.

## Contrôle visuel

Chaque planche contient quatre vues de silhouette, le visage, la comparaison humaine et dix-huit instants de marche, course et interaction. Les aperçus de rue chargent le constructeur de la véritable ville. Toutes ces images viennent du rendu WebGL.

| Profil | Hauteur | Étude |
|---|---:|---|
| Le Désarticulé | 3 m | [Planche](factory/etude-0.webp) |
| Le Massif | 12 m | [Planche](factory/etude-1.webp) |
| Le Souriant | 10 m | [Planche](factory/etude-2.webp) |
| Le Colosse | 15 m | [Planche](factory/etude-3.webp) |
| Le Vieillard | 6,2 m | [Planche](factory/etude-4.webp) |
| Le Courbé | 8 m | [Planche](factory/etude-5.webp) |
| Le Décharné | 9,5 m | [Planche](factory/etude-6.webp) |
| Le Sprinteur | 6,5 m | [Planche](factory/etude-7.webp) |
| L’Asymétrique | 13,2 m | [Planche](factory/etude-8.webp) |
| Le Silencieux | 10,4 m | [Planche](factory/etude-9.webp) |

Les premières images ont révélé une mèche traversant un œil, un décalage entre iris et paupières, des poses de marche trop ouvertes et une caméra de rue occultée par des façades. Les itérations suivantes ont changé l’implantation capillaire, la déformation commune des couches du visage, les cycles utilisés et l’axe de prise de vue.

Le sourire, les plis et les sourcils restent stylisés en gros plan. La base humaine et les vêtements restent reconnaissables entre plusieurs profils. La prise utilise un contact piloté par IK au poignet et un enroulement des doigts. Les doigts ne simulent pas individuellement la collision avec le corps de la victime. Les six variantes ne constituent pas six chorégraphies de capture de mouvements à deux acteurs. Le poids GPU affiché est une estimation de géométrie. Les performances sur Android et iPad physiques restent à mesurer.

[Résultats et protocole de test](TITAN-FACTORY-TESTS.md)
