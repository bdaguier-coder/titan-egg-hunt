# Architecture

Application statique ES modules, Three.js r170 conservé dans `vendor`. Import map locale, GLTFLoader local, aucune dépendance CDN à l’exécution.

| Module | Responsabilité |
|---|---|
| `src/main.js` | Écrans, réglages, noms, classement et gestion des erreurs |
| `src/game.js` | Boucle, caméra, lumière, œufs, géants, partie, capture et rendu |
| `src/world.js` | Architecture, décors assemblés par matériau, toits et collisions |
| `src/boroughs.js` | Cinq quartiers, lotissement déterministe, maisons instanciées, portes mobiles et trois niveaux de détail |
| `src/navigation.js` | Recherche de passage avec deux cartes de dégagement, suivi des rues et contournement des murs |
| `src/giants.js` et `src/lod.js` | Dix profils morphologiques et silhouettes animées simplifiées à distance |
| `src/capture.js` | Mouvement de la mâchoire et des dents, repère buccal animé, projections et retour visuel de morsure |
| `src/actors.js` | Chargement cloné des squelettes, animation, costumes, cape et IK |
| `src/input.js` | Pointeurs distincts pour joystick et caméra, clavier, boutons |
| `src/audio.js` | Musique originale synthétisée, ambiance et effets sans réseau |
| `src/rules.js` | Règles, tirages d’emplacements, valeurs et classement |
| `src/physics.js` | Résolution des obstacles et gravité |
| `src/traversal.js` | Visée par rayon, points d’accroche, position de la nuque et champ de vision |
| `src/pov.js` | Caméra à hauteur des yeux, guide de câble et représentation de l’épée en vue subjective |
| `src/fullscreen.js` | Entrée et sortie du plein écran, retour du navigateur et repli sur mobile |
| `sw.js` | Cache PWA limité au périmètre de ce jeu |

## Données

Les réglages utilisent `teh-settings-v1` et les vingt meilleurs scores `teh-scores-v1` dans localStorage. Aucun nom ni score n’est transmis à un serveur. Un échec du stockage ne doit pas empêcher de jouer. Les résultats deviennent volatils si le navigateur refuse localStorage. Pas de synchronisation entre tablettes dans cette version.

## Personnages

Les trois fichiers GLB de jeu sont des transformations de ressources CC0 de CharacterCreator/MakeHuman, et contiennent un squelette articulé et douze animations. Les deux fichiers féminins contiennent chemise, veste, pantalon, bottes et cheveux. La cape et l’équipement sont ajoutés par le moteur. Le corps couvert est retiré pour limiter les intersections. Le fichier du Titan garde un short couvrant le bassin.

Le script `tools/build_characters.py`, exécuté dans Blender 4.3.2, applique les morphologies, fusionne les vêtements sur le squelette principal, retire les cibles de morphing et réduit les textures intégrées. Les GLB sources CC0 sont conservés avec la livraison pour une reconstruction sans téléchargement fragile. Le code d’exécution upstream de CharacterCreator n’a pas été copié.

## Déplacements

La marche utilise des pas maximaux de 16 ms. Le rez-de-chaussée des 207 maisons utilise les mêmes pans de murs pour les collisions et pour les ouvertures du décor. Le joueur traverse les portes dans les deux sens. Les Titans rencontrent un obstacle sur toute l’emprise de la maison. Un témoin indique quand le joueur est à couvert.

Un rayon part de la caméra au pixel touché, ou au centre du viseur pour le bouton et le clavier. Le premier impact visible est comparé aux volumes mobiles des Titans puis à la portée du câble mesurée depuis le joueur. Les volumes simples de la ville servent aussi à la caméra et à l’occlusion. Le câble tire par pas de 16 cm au maximum, accepte la direction du joystick, le décrochage et un nouveau tir pendant le vol.

La vue subjective suit la position du contrôleur à hauteur des yeux. Le panoramique et l’inclinaison pilotent le même rayon de visée dans les deux vues. Le câble rejoint le guide du poignet en vue subjective. Durant la capture, la caméra suit le personnage soulevé et regarde le Titan. Le choix de perspective utilise le champ booléen `pov` des réglages locaux. Les profils existants démarrent en vue extérieure.

## Titans

Une cible visible dans le champ de vision déclenche la course. Après perte de vue, le Titan rejoint brièvement la dernière position observée. Entrer dans une maison interrompt immédiatement la poursuite. Le point d’accroche sur un Titan suit ses déplacements et sa rotation. Une accroche dorsale peut mener à une prise à la nuque. La frappe manuelle à l’épée déclenche la chute. Une approche frontale déclenche la cinématique de capture. Les dix Titans reviennent au début de chaque partie.

## Rendu et collisions de la ville

La surface utile passe de 124,5 × 124,5 m à 278 × 278 m. Le noyau central conserve les départs et les trajets historiques. Huit modules de maison permettent 207 implantations. Les orientations des parcelles, les décalages de rangées, les places ménagées pour les marchés, les passages entre cours et le beffroi différencient les quartiers. Les pièces utilisent des enveloppes ouvertes et des objets 3D. Cent maisons disposent d’un escalier et d’un plancher supérieur. Les objets manipulables par le joueur restent les œufs et l’équipement. La vaisselle, les livres et le mobilier sont décoratifs.

Le grappin vise les surfaces des façades, des toits, des rebords et des portes. Il accélère progressivement et conserve une partie de la vitesse lors du changement de câble ou du décrochage. Les Titans accélèrent à vue et suivent la dernière position aperçue. Les bâtiments restent infranchissables à leur gabarit. Les maisons utilisent le même repère local pour les escaliers, les points de collecte et les collisions quelle que soit leur orientation.

## Performance

L’atlas partagé de 2 048 px couvre les huit familles architecturales. Chaque famille possède trois géométries instanciées. La scène sélectionne les exemplaires dans le champ de vision et réserve les petits objets aux pièces proches. Les lots sont préparés au chargement. Le détail des quartiers s’active pendant le déplacement. Les teintes basse qualité emploient un éclairage Lambert sur les bâtiments et le décor statique. À distance, les silhouettes des géants gardent les poids du squelette avec moins de triangles et une fréquence d’animation réduite. La simulation des géants très éloignés est suspendue. Les ombres dynamiques suivent le joueur sur matériel compatible, hors réglage Économie. Les presets et les mesures figurent dans `TESTS.md`.

## Évolutions

Les règles n’utilisent pas la scène 3D et pourront être placées derrière une simulation indépendante. Pour un multijoueur, créer d’abord une couche de session et un état autoritaire, puis remplacer les entrées locales par des commandes horodatées. Ne pas partager localStorage entre appareils. Séparer les descriptions des cartes de leur construction avant d’ajouter une deuxième ville. Les acteurs acceptent d’autres fichiers GLB compatibles avec le squelette et les clips.

## Mise à jour

Après une modification, exécuter les tests pertinents, vérifier le rendu, reconstruire `sw.js` avec `tools/build_offline.py`, documenter le changement et publier. Le cache contient une empreinte du contenu. Une mise à jour déjà téléchargée devient active lorsque les anciennes instances sont fermées, ce qui évite de changer les fichiers au milieu d’une partie.
