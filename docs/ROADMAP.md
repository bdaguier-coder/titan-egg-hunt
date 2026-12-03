# Feuille de route de Titan Egg Hunt

## Village 3.6

Le mode Solo — Village commence au Vieux-Marché. Solo — Survie commence près de la brèche. Les deux modes placent dès le départ des Titans dans les sept quartiers et gardent un groupe en approche derrière la muraille. La population reste limitée à 100 Titans.

Les 288 habitants comprennent des hommes, des femmes et des enfants. Douze occupations, plusieurs silhouettes et des vêtements variés apparaissent dans la rue et les maisons. Une conversation alterne les répliques du joueur et du PNJ dans des bulles.

Les objets de décor portables, les chats, chiens, poules et coqs se ramassent et se posent. Le bouton Lancer ou la touche C lance vers le viseur. La touche J ou le bouton Poser lâche l’objet près du joueur. Un impact direct provoque une poursuite du lanceur. La collision avec le décor bloque la trajectoire.

## Radar et écurie 3.5

Survie repart au Vieux-Marché. Le radar indique la direction et la distance de la brèche et de l’écurie. Le bâtiment de l’écurie est ouvert sur le marché. Deux chevaux y attendent. À cheval, la marche et la course atteignent cinq fois leurs vitesses à pied. Le bouton de monture et la touche H permettent de monter et de descendre. Quatre éclaireurs restent répartis dans la ville. Pendant une capture, les deux rangées de dents gardent des couronnes arrondies de taille constante.

## Départ de Survie et progression en ville 3.4.2 · état précédent

Survie commence elle aussi devant la brèche. Le harnais reste à récupérer dans une maison proche. Des groupes progressent vers les quartiers du centre et du sud. Les éclaireurs autonomes étourdissent les Titans et assistent les habitants. Un éclaireur peut éliminer un Titan sur ordre du joueur.

## Départ de l’invasion 3.4.1

Le menu propose Invasion en premier. La caméra montre la brèche depuis l’avenue. Les 18 premiers Titans s’avancent en plusieurs groupes dès l’ouverture, vers des habitants qui se dispersent. Le premier mouvement rend immédiatement la caméra au joueur. En Survie, un indicateur affiche la direction et la distance de la brèche.

## Titan Invasion Engine 3.4

Chaque partie crée 100 Titans persistants, dont les groupes attendant à l’extérieur de la muraille. La brèche nord ouvre la progression vers les quartiers. Un compteur partagé suit les éliminations. Douze démarches et les morphologies de Titan Factory différencient les individus. La simulation continue en dehors du champ de la caméra. Voir [architecture, contrôles et mesures](TITAN_INVASION.md).

## Breach Engine 3.4 · état précédent

Solo Invasion ouvre la muraille nord aux vagues de Titans. La population panique, cherche refuge et réagit aux captures. Les éclaireurs peuvent intervenir pendant une saisie ou escorter les fuyards. Le test rapide cadre l’entrée puis la capture et la morsure. Voir [Breach Engine](BREACH_ENGINE.md) pour les accès directs, les limites et la validation.

## Titan Factory 3.3

Vingt et un profils de Titans, un squelette et des animations partagés, quatre niveaux de détail et une galerie 3D accessible depuis le menu principal. Les parties sélectionnent leurs modèles à partir d’une graine commune en multijoueur. La population active dépend du profil matériel, jusqu’à dix Titans sur ordinateur. Voir [le système de production et sa validation](TITAN_FACTORY.md).

## Graphic Engine 3.2

Cinq profils, résolution dynamique réversible, réglages accessibles depuis la pause, textures locales, relief du bâti, éclairage, ciel et visibilité de la ville retravaillés. Les 1 029 bâtiments, les Titans et les modes multijoueurs continuent à utiliser les systèmes de la 3.1. Voir [l’audit et les comparaisons](GRAPHIC-ENGINE.md).

## Titan Behavior Engine 3.1

L’audit a comparé les huit modules ciblés sur `main` au commit `51f982e` et dans les fichiers servis par GitHub Pages. Ils étaient identiques. Le rendu masquait un Titan à 82 m en qualité basse et à 134 m avec les autres réglages. La recherche d’un habitant s’arrêtait à 18 m.

La logique d’un Titan est désormais indépendante du rendu. Les cibles sont indexées dans des cellules de 16 m et évaluées avec une cadence croissante selon la proximité. Les Titans mémorisent la dernière position d’une cible, peuvent réagir aux cris, contourner un obstacle, inspecter un refuge et reprendre une poursuite après un étourdissement. Le rendu utilise trois niveaux de détail du squelette existant et élimine les modèles hors champ. Le mode léger conserve la limite de quatre Titans actifs héritée de la version précédente.

Les habitants interrompent leur occupation, alertent le voisinage, fuient ou rejoignent un refuge. Les éclaireurs proches peuvent intervenir de leur propre initiative. Lors d’une saisie, le PNJ suit la main animée, avec vérification de la portée, du trajet de la prise et des collisions. Les dégâts des bâtiments restent pendant la partie. Les modifications de collision invalident les itinéraires déjà calculés. En multijoueur, l’hôte envoie les dégâts et l’état de la population aux invités.

## Rejouer et vérifier

Sur GitHub Pages, ouvrir [le mode diagnostic](https://bdaguier-coder.github.io/titan-egg-hunt/?diagnostics=1), démarrer en solo et toucher **Tester une poursuite**. La première scène montre un habitant en fuite et sa saisie. Dans la seconde, un autre habitant atteint un refuge que le Titan inspecte et endommage. Le panneau affiche les états, les cibles, les compteurs d’interaction et les métriques du moteur de rendu. Redémarrer une partie pour retrouver le comportement normal dans toute la ville.

`npm test` exécute les tests Node, dont les tests de mémoire de cible, de refuge, de portée, de reprise après interruption, de partition et de niveau de détail. Pour les vérifications dans Chromium avec Playwright, lancer `CHROME_BIN=/chemin/vers/chromium python3 tools/check_living_city.py`. Le script vérifie notamment le scénario, la visibilité au-delà de 134 m, le mouvement hors caméra, les dégâts et la mise à jour des passages, les deux modes multijoueurs sur le réseau local et le lancement solo hors connexion. La diffusion publique peut être vérifiée avec `tools/check_public_rooms.py`.

Le service worker prépare le nouveau cache avant de prendre le contrôle. Le lanceur installé demande aussi une mise à jour à l’ouverture. Une partie déjà affichée peut se poursuivre avec sa version chargée. La nouvelle version est utilisée à la navigation suivante.

## Prochaines sessions

Mesurer la fréquence d’affichage, la mémoire et le temps de chargement lors de parties complètes sur tablette Android et iPad. Le seuil de 30 images par seconde reste une cible matérielle. Un rendu logiciel sur Chromium permet de contrôler le comportement et la compatibilité WebGL, mais ne mesure pas les performances sur tablette.

Ajuster ensuite l’équilibre entre la vitesse des Titans, l’accès aux refuges et la fréquence des interventions des éclaireurs. Tester quelques parties complètes à deux, sur des réseaux différents, avant d’enrichir les animations et la variété de la population.
