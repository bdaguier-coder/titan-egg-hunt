# Architecture

Application statique ES modules, Three.js r170 conservé dans `vendor`. Import map locale, GLTFLoader local, aucune dépendance CDN à l’exécution.

| Module | Responsabilité |
|---|---|
| `src/main.js` | Écrans, réglages, noms, classement et gestion des erreurs |
| `src/game.js` | Boucle, caméra, lumière, œufs, géants, partie, capture et rendu |
| `src/world.js` | Architecture, décors assemblés par matériau, toits et collisions |
| `src/actors.js` | Chargement cloné des squelettes, animation, costumes, cape et IK |
| `src/input.js` | Pointeurs distincts pour joystick et caméra, clavier, boutons |
| `src/audio.js` | Musique originale synthétisée, ambiance et effets sans réseau |
| `src/rules.js` | Règles, tirages d’emplacements, valeurs et classement |
| `src/physics.js` | Résolution des obstacles, gravité et chemin du grappin |
| `sw.js` | Cache PWA limité au périmètre de ce jeu |

## Données

Les réglages utilisent `teh-settings-v1` et les vingt meilleurs scores `teh-scores-v1` dans localStorage. Aucun nom ni score n’est transmis à un serveur. Un échec du stockage ne doit pas empêcher de jouer. Les résultats deviennent volatils si le navigateur refuse localStorage. Pas de synchronisation entre tablettes dans cette version.

## Personnages

Les trois fichiers GLB de jeu sont des transformations de ressources CC0 de CharacterCreator/MakeHuman, et contiennent un squelette articulé et douze animations. Les deux fichiers féminins contiennent chemise, veste, pantalon, bottes et cheveux. La cape et l’équipement sont ajoutés par le moteur. Le corps couvert est retiré pour limiter les intersections. Le fichier du Titan garde un short couvrant le bassin.

Le script `tools/build_characters.py`, exécuté dans Blender 4.3.2, applique les morphologies, fusionne les vêtements sur le squelette principal, retire les cibles de morphing et réduit les textures intégrées. Les GLB sources CC0 sont conservés avec la livraison pour une reconstruction sans téléchargement fragile. Le code d’exécution upstream de CharacterCreator n’a pas été copié.

## Déplacements

L’intégration des déplacements est découpée en pas maximaux de 16 ms. Les façades sont des obstacles rectangulaires élargis au rayon du personnage ; les toits ont une hauteur analytique. Le grappin effectue une montée verticale, une translation au-dessus des maisons puis une descente au toit. Il ne représente pas une simulation de câble ou un équipement tridimensionnel complet.

## Titans

Quatre acteurs avec des patrouilles sur chemins prédéfinis et une détection limitée par distance, hauteur et rayons d’occlusion. La poursuite se prolonge brièvement après la perte de vue. La capture fige le jeu, utilise des chaînes IK pour le bras et les jambes puis termine au noir. L’IA ne sait pas planifier une route complexe autour d’un quartier.

## Performance

Géométrie statique fusionnée par matériau ; géométrie et textures partagées entre géants ; particules réutilisées ; aucun post-traitement lourd. Qualités Économie, Équilibrée, Élevée et Automatique. Automatique abaisse la résolution après une période de rendu lent. Le logiciel de test et le matériel réel déterminent la cadence ; 30–60 i/s est un objectif, pas une mesure validée sur iPad ou Android.

## Évolutions

Les règles n’utilisent pas la scène 3D et pourront être placées derrière une simulation indépendante. Pour un multijoueur, créer d’abord une couche de session et un état autoritaire, puis remplacer les entrées locales par des commandes horodatées. Ne pas partager localStorage entre appareils. Séparer les descriptions des cartes de leur construction avant d’ajouter une deuxième ville. Les acteurs acceptent d’autres fichiers GLB compatibles avec le squelette et les clips.

## Mise à jour

Après une modification, exécuter les tests pertinents, vérifier le rendu, reconstruire `sw.js` avec `tools/build_offline.py`, documenter le changement et publier. Le cache contient une empreinte du contenu. Une mise à jour déjà téléchargée devient active lorsque les anciennes instances sont fermées, ce qui évite de changer les fichiers au milieu d’une partie.
