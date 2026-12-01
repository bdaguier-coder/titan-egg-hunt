# La cité médiévale

La version 4 prolonge le jeu publié sur GitHub Pages. Le marché reste le point de départ des trois modes. La durée de dix minutes, les 36 œufs, le harnais, les recharges de gaz, les scores locaux et le lanceur installé sont conservés. Une sauvegarde de la version précédente se trouve sur la branche `sauvegarde/avant-cite-medievale-2026-11-30`, au commit `1e225cd`.

## Explorer

La cité compte 1 029 maisons sur sept quartiers. Le relief des parcelles monte de 0 à 25,2 mètres. Les enceintes atteignent 41 mètres. Deux longs escaliers conduisent aux postes du chemin de ronde. On peut courir d’une tour à l’autre, sauter et reprendre le grappin. Le verger abrite un passage couvert. Deux petits ponts franchissent le bief près des ateliers. Les pièces utilisent 32 distributions de cloisons et 16 usages domestiques ou professionnels. Certaines maisons ont une cave, un grenier, des escaliers et un balcon.

Les 96 habitants alternent activités et déplacements. Ils changent de comportement à l’approche d’un Titan. Les poules, coqs, chats, chiens, oiseaux, chevaux et attelages utilisent des modèles articulés originaux. Les chariots suivent des circuits de livraison et la charrue parcourt les rangées du champ. Les gestes de travail sont des animations courtes. L’échange commercial et les cultures n’ont pas d’économie simulée.

Le bouton contextuel apparaît près des personnages, des animaux et des accessoires. On peut saisir une poule, un tonneau, une caisse, une chaise, une bouteille ou un panier. Les éclaireurs portent une cape et un insigne originaux. Un joueur peut en recruter quatre, leur donner un ordre et les libérer. Le chien peut également accompagner le joueur. Le nourrissage de la poule constitue une mission secondaire. Le texte des dialogues et la synthèse sonore sont locaux. Les répliques sont sous-titrées et la lecture vocale utilise les capacités du navigateur.

## Fonctionnement

`city-plan.js` calcule le même parcellaire sur chaque appareil et écarte les constructions qui se chevauchent. `boroughs.js` regroupe les maisons par secteur et utilise trois niveaux de détail. Les groupes d’intérieurs et de façades partagent des géométries réutilisables. Les données de placement et de collision restent en mémoire pendant la manche. Les intérieurs proches sont affichés à la demande. Les secteurs visibles sont sélectionnés selon le champ de vision, la distance et la hauteur. Le relief lointain utilise un maillage simplifié.

`world.js` indexe les volumes des rues, meubles et maisons utilisés pour marcher, se cacher et accrocher un câble. `room-routes.js` cherche un passage dans les pièces avec les mêmes collisions que le joueur. `living-city.js` gère les ordres, les interactions et les objets portés. Une seule machine arbitre la propriété d’un objet, la cible d’un soldat et les dégâts, puis réplique les événements aux deux joueurs. Le salon privé utilise le transport multijoueur existant.

## Vérification et limites

Lancer `npm test` pour les contrôles de génération, de diversité, de navigation, de combat et de commandes. `python3 tools/verify_assets.py` contrôle les ressources installables. Avec Playwright et Chromium, `CHROME_BIN=/chemin/vers/chrome python3 tools/check_living_city.py` exerce le chargement du jeu, les portes, les escaliers, le suivi et le combat d’un éclaireur, la manipulation tactile d’une poule, les deux modes réseau sur le relais local et le lancement solo hors connexion.

Le 30 novembre 2026, les 36 tests automatisés sont passés. Le contrôle dans Chromium a validé 2 058 accès sur les 1 029 maisons et les deux montées jusqu’à 41,025 mètres. Un éclaireur recruté a rejoint le joueur dans une maison, puis utilisé son câble pour attaquer un Titan. Le second joueur a pu prendre et lancer une poule en réseau. Les deux modes multijoueurs ont démarré dans deux sessions reliées au serveur local. Le lanceur a rouvert une partie solo avec le réseau désactivé.

Au départ du marché, le rendu logiciel SwiftShader a donné 5,9 images/s sur 65 images, en mode léger avec un écran de 800 × 480. Le dernier échantillon comptait 192 appels de dessin et environ 183 300 triangles. Le seuil de 30 images/s reste à mesurer sur tablette Android physique. Les essais réseau locaux utilisent deux sessions de navigateur. La voix française, les commandes simultanées sur deux tablettes physiques et les performances d’une escouade dans chaque combinaison de pièces restent à vérifier sur matériel. Les activités et les modèles animaux sont stylisés. Les attelages utilisent des collisions simplifiées. Il n’y a pas de conduite de charrette ni de tir des canons. La destruction utilise quatre états préconstruits par famille de bâtiment.
