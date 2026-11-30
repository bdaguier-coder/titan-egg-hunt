# Essais de Titan Egg Hunt

## Version 3.0 · 28 novembre 2026

32 tests Node vérifient les règles et les interactions. En navigateur, deux sessions tactiles reliées par le serveur local ont vérifié l’attribution unique des œufs, les inventaires individuels, l’effondrement commun, la défaite au premier décès, la victoire aux points et le match nul. Le chronomètre est avancé pour tester le signal des dix minutes.

Le duel a également été joué sur deux clients. Les essais couvrent le déplacement du Titan, sa vue subjective, son zoom d’observation, la frappe d’une maison, la saisie d’un habitant à l’intérieur et sa disparition sur les deux écrans. La capture définitive donne la victoire au Titan. L’expiration du temps la donne à l’humain.

Le site GitHub Pages a été ouvert depuis deux processus Chrome indépendants. Dans les deux modes réseau, l’un a créé le salon, l’autre a saisi le code en minuscules et les deux sont entrés en partie. Les commandes de pause, reprise et déconnexion ont traversé la connexion publique dans les deux sens. Une deuxième exécution a fait ramasser un œuf par le second joueur puis a conduit le premier au même emplacement : aucun double point. Le Titan a ensuite capturé le joueur distant et les deux écrans ont annoncé sa victoire. [Essai des deux parties publiques](https://github.com/bdaguier-coder/titan-egg-hunt/actions/runs/46165921192)

Le lanceur Android, le démarrage hors ligne après mise en cache et le bouton POV ont également été testés avec un navigateur tactile émulé. Sur iPadOS simulé, WebKit a chargé le jeu publié et exécuté une partie avec POV actif ; le chronomètre indiquait 09:52. [Essai iPadOS](https://github.com/bdaguier-coder/titan-egg-hunt/actions/runs/46167862026)

Chrome a chargé les ressources et le menu sur une tablette Android 15 virtuelle. Les anciens raccourcis Android qui ciblent l’accueil passent par le lanceur allégé. L’essai Android du parcours complet n’a pas pu retrouver l’icône sur le lanceur après la demande d’installation. La réouverture d’une partie par cette icône sur la tablette de Sarah reste à confirmer. La fluidité sur les tablettes physiques de la famille reste à mesurer.

## Version 2.1 · 28 novembre 2026

Essais Chromium avec commandes tactiles et clavier : ramassage du harnais, trente tirs, réserve vide, recharge manuelle, capture en écran partagé et résultat commun sur deux sessions reliées par le serveur local. Le lancement Android et la reprise hors ligne ont été vérifiés en émulation. Le démarrage sur la tablette physique de Sarah et la connexion WebRTC directe entre deux appareils restent à confirmer.

## Version 2.0 · 27 novembre 2026

Trente tests Node couvrent la logique existante, les deux accès de chacune des 207 parcelles, les repères des maisons orientées, les escaliers, deux gabarits de navigation, les vitesses de poursuite et la chronologie de la mâchoire. Les trois modèles GLB disposent d’un squelette et de douze clips chacun. Les dépendances hors ligne sont contrôlées à la construction.

Les essais suivants utilisent Chromium, WebGL 2 et un écran de 1 024 × 640. Le clavier, les touchers et les changements de vue traversent les commandes du jeu. Les scènes reproductibles de combat et d’escalier fixent la position initiale des acteurs. La longue séquence de vol utilise la visée centrale du jeu et des pas de simulation de 16 ms.

| Situation | Vérification effectuée |
|---|---|
| Départ et chasse | Chargement des dix corps, déplacement au clavier, collecte du premier œuf, score et huit types d’emplacements présents |
| Maisons | Entrée, perte de vue du Titan, sortie, ascension d’un escalier jusqu’au plancher à 3,26 m. Inspection du mobilier en POV |
| Grappin et propulsion | Cinq prises successives de façade. Après la première, altitude minimale supérieure à 6 m et vitesse de traction atteignant 45 m/s |
| Poursuite et combat | Démarrage de la course à vue. Prise dorsale, montée, frappe manuelle et chute. Le tir frontal déclenche la capture |
| Capture | Géants de 3, 8,2 et 15 m. Test en vue subjective et extérieure. Levée de la joueuse, arrivée de la main à proximité de la bouche, déclenchement unique de la morsure et fin de partie. Projections activées ou supprimées selon le réglage |
| Commandes | Deux lames en POV, bascule dans les deux sens pendant une accroche, persistance de la caméra après rechargement. Plein écran et retour depuis le menu et la pause dans Chromium |
| Hors connexion | Après mise en cache complète, coupure réseau du navigateur, rechargement, démarrage d’une nouvelle partie et activation du POV |
| Stabilité | Aucun événement d’erreur JavaScript pendant les parcours vérifiés |

### Cadence observée

Chromium utilise ici le moteur de rendu logiciel SwiftShader. Sur une vue de rue tenue fixe, 24 intervalles d’affichage par qualité ont donné 11,2 images/s en Économie, 6,9 en Équilibrée et 4,7 en Élevée. La résolution interne était respectivement la moitié, 63 % et 80 % de la taille de l’écran. Sur 35 intervalles pendant une partie active en Économie, le moteur a rendu 7,3 images/s, environ 132 000 triangles et 138 appels de dessin pour cette vue. Les ombres dynamiques étaient désactivées sur ce moteur logiciel. Ces mesures portent sur des séquences courtes. L’objectif de 30 à 60 images/s reste à vérifier sur une tablette physique avec GPU accéléré, ainsi que Safari iPad, le son sur les haut-parleurs de l’appareil et la chauffe en partie prolongée.

## Version 1.2 · 27 novembre 2026

Les 26 tests Node couvrent également l’origine et la direction du viseur en POV et l’affichage de l’épée lors de la frappe. En Chromium avec commandes tactiles simulées, la bascule a été vérifiée dans les deux sens, au sol et accroché à une façade. Après rechargement, la sélection de la deuxième exploratrice affiche le personnage en extérieur puis retrouve le POV au lancement. En vue subjective, le tir dans le dos, la montée, la frappe à la nuque, la capture de face et l’entrée dans un refuge ont été essayés dans la scène 3D. La fluidité sur tablette physique reste à vérifier.

## Version 1.1 · 27 novembre 2026

Les 24 tests Node passent. Ils couvrent notamment les points de visée distincts, la portée, l’occlusion par un mur, l’orientation du Titan, le déplacement de l’ancrage, l’accès par les portes, le refuge et les conditions nécessaires pour déclencher une frappe.

Les essais en Chromium avec entrée tactile simulée et scène 3D complète ont utilisé des positions de départ fixées pour reproduire les situations. Un toucher a accroché une façade à des coordonnées précises et un second tir a changé le point d’appui. Un tir dans le dos a permis de monter à la nuque et de déclencher la chute à l’épée. Le même tir de face a déclenché la capture. Un Titan en course a perdu la joueuse au franchissement du seuil. La sortie de la maison a été vérifiée. Les commandes de plein écran ont été essayées depuis l’accueil et la pause. La fluidité et l’ergonomie sur tablette physique restent à mesurer.

## Historique des essais de la version 1.0


La construction et les essais locaux ont été réalisés. La publication publique et les essais sur de véritables tablettes restent nécessaires avant réception complète. Les constatations suivantes ne constituent pas un relevé de performances matérielles sur iPad ou Android.

## Tests automatisés effectivement exécutés

`node --test tests/*.test.js` : **19 tests passés, 0 échec** lors du dernier passage.

| Vérification | Résultat |
|---|---|
| Deux pointeurs distincts : joystick et caméra simultanés | Passé sur la vraie classe Controls avec événements synthétiques |
| Annulation du joystick sans arrêter le second pointeur | Passé |
| Clavier, course, saut et remise à zéro après perte de focus | Passé |
| Absence d’actions tactiles quand le jeu est désactivé | Passé |
| Cent tirages : 36 emplacements distincts, 23 au sol et 13 sur les toits | Passé |
| Renouvellement des positions entre deux chasses | Passé |
| Catégories, total maximal de 820 et seuils des médailles | Passé |
| Chronomètre et dernière seconde, sans valeur négative | Passé |
| Blocage des quatre faces d’un bâtiment | Passé |
| Déplacement rapide subdivisé sans traverser une façade | Passé |
| Gravité et réception au sol et sur un toit | Passé |
| Grappin : montée verticale, franchissement et arrivée au toit | Passé |
| Classement trié et limité à vingt entrées | Passé |
| Stockage corrompu ou indisponible sans blocage du jeu | Passé |
| Cheminée : obstacle au niveau du toit, aucun obstacle fantôme au sol | Passé sur la fonction de collision réelle |
| Tronc et franchissement d’une caisse au-dessus de sa hauteur | Passé |
| Pentes des toits, réception et absence de téléportation depuis le sol | Passé |
| Limite de ville cohérente avec les murs | Passé |
| Cent corrections de capture sans dérive d’une animation constante | Passé sur un Actor réel avec squelette de test |

`python3 tools/verify_assets.py` : trois GLB articulés vérifiés, douze animations présentes dans chacun, aucun lien d’image externe dans les GLB, icônes du manifeste présentes, trente-quatre ressources de fonctionnement hors ligne présentes. Vérification syntaxique des modules JavaScript passée.

## Essais effectivement observés dans le navigateur

Le navigateur de contrôle initial ne permettait pas de créer un contexte WebGL. Les essais 3D ont ensuite été effectués avec un Chromium officiel distinct, rendu logiciel SwiftShader, contrôlé par l’interface native. Les illustrations du menu n’ont pas été utilisées comme preuve du rendu en jeu.

| Parcours | Constat |
|---|---|
| Ouverture et menu | Chargement achevé, bouton Jouer et menus visibles |
| Sélection des personnages | Les deux exploratrices sont visibles en 3D, avec coiffures différentes ; la sélection et le nom changent |
| Partie et caméra à la troisième personne | Ville texturée, exploratrice, géants, œufs, interface et chronomètre affichés |
| Marche et collecte au clavier | Œuf récupéré, compteur incrémenté, score observé à 10 et 25 selon la partie |
| Détection et capture | Contact déclenche la cinématique, saisie/levage et coupure au noir, puis écran de défaite |
| Corrections de capture | Une dérive cumulative du squelette a été identifiée, corrigée par restauration de la pose animée, puis la séquence a été rejouée |
| Statistiques de défaite | Œufs, score, temps de survie, record et reprise visibles |
| Grappin et toits | Propulsion au-dessus des maisons, câble visible, réception et maintien sur le toit observés |
| Réception après saut | Stabilité du personnage sur le toit observée après l’action |
| Pause, reprise et relance | Parcours effectués pendant les essais |
| Victoire réelle à 180 secondes | Écran Mission accomplie, survie 03:00 et médaille Bronze observés |
| Persistance | Record de 25 conservé et réutilisé après plusieurs rechargements, puis consultation du classement à compléter si non faite |
| Format tablette 1024 × 640 | Interface complète sans débordement, joystick et boutons visibles |
| Commandes au pointeur dans ce format | Maintien sur le joystick provoque une collecte de 50 points ; glissement à droite modifie la caméra |
| Orientation 640 × 1024 | Message demandant le paysage affiché ; la partie se met en pause |
| Hors connexion au serveur | Serveur HTTP de test arrêté, ouverture d’index.html depuis le cache réussie, modèles chargés et partie 3D avec grappin lancée sans serveur |

Le format tablette utilise `tests/tablet.html`, une fenêtre du jeu dans un cadre de dimensions fixes. Il ne simule pas le GPU, le système d’exploitation ni la gestion tactile matérielle d’un iPad. L’émulation tactile par les outils de développement du navigateur était interdite par la configuration de l’environnement ; cette restriction n’a pas été contournée. Les deux pointeurs simultanés ont donc été vérifiés par les tests synthétiques du contrôleur, séparément du test visuel de format.

## Limites et vérifications encore ouvertes

Le rendu logiciel de test a affiché environ 3 à 11 images/s selon la vue et la taille de la fenêtre. **Ce résultat ne prouve pas l’objectif de 30–60 images/s sur tablette**, qui reste à mesurer. La scène compte environ 390–410 k triangles dans les vues relevées. La qualité Économie désactive les ombres ; Automatique réduit la résolution si nécessaire. Le classement reste local à un navigateur et un appareil. La musique est une synthèse originale adaptative, pas un enregistrement d’orchestre. La ville est un extérieur compact ; les maisons de la version 1.0 n’avaient pas d’intérieurs visitables. Les géants utilisent des variations d’un maillage CC0 commun et une IA simple.

Les cinématiques sont procédurales ; une validation de leur cadrage aux quatre tailles de géants reste souhaitable. La détection et les collisions générales ont été essayées, mais une exploration exhaustive de chaque façade et de chaque angle de caméra n’a pas été réalisée. Les collisions des cheminées et des troncs et la correction de dérive sont couvertes par les cinq derniers tests, utilisant les modules réels. Une exploration manuelle exhaustive reste à faire.

Le 27 novembre 2026, GitHub Pages a déployé la version `c5347e5` depuis `gh-pages`. Les 67 fichiers de cette version correspondent à l’archive de livraison. Les 19 tests automatiques ont réussi. La page publique, les trois modèles jouables et les autres ressources vérifiées en HTTPS correspondent aux fichiers de cette version. Une partie a démarré dans Chromium depuis l’adresse publique. Le chronomètre, la pause et la reprise ont été vérifiés. [Ouvrir le jeu](https://bdaguier-coder.github.io/titan-egg-hunt/)

## Vérifications sur appareils physiques

Safari iPad et Chrome Android : deux doigts réels simultanés, confort/latence, plein écran, orientation, son après geste initial, ajout à l’écran d’accueil, persistance, lancement en mode avion, mémoire, chauffe et cadence pendant plusieurs parties. Le code de manifeste et le cache sont préparés ; l’installation sur tablette physique n’a pas été effectuée.
