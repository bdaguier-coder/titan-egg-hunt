# TITAN EGG HUNT

Aventure 3D originale en vue extérieure ou subjective, conçue pour tablette en paysage. Projet indépendant de ChatGPT Sites. Le solo fonctionne hors ligne. Les salons privés utilisent une connexion réseau sans compte joueur. Le code est modulaire et toutes les ressources du jeu sont locales.

**[Jouer à Titan Egg Hunt](https://bdaguier-coder.github.io/titan-egg-hunt/)**

## The Living City

En solo, le marché est paisible pendant deux minutes. Le rempart s’ouvre ensuite au nord. Les Titans franchissent cette brèche au rythme de la manche. Les plafonds de vague sont de 3 à 2 minutes, 8 à 3 minutes, 16 à 5 minutes et 25 à 8 minutes. Les arrivées sont espacées. Vaincre un Titan libère une place pour une nouvelle arrivée.

Le **Sac et carnet** affiche les points de vie, les objets, les pièces et les missions du marché. En solo, appuie sur **I** pour ouvrir le carnet, **C** pour parler ou manipuler les objets transportables et **V** pour utiliser le décor proche. Les mêmes actions sont disponibles avec les boutons tactiles. Cherche Agnès, Robin, Maud, Étienne et Ysabeau autour du marché. Le mode **Survie** rend les poursuites plus rapides.

Les deux modes multijoueurs conservent leurs règles. Les missions, transactions et points de vie du carnet sont propres au solo. La chasse comporte toujours 36 œufs et les parties durent dix minutes. Le mode solo peut démarrer hors ligne après le premier chargement complet.

## Jouer

Le harnais est dans une maison du Vieux-Marché. Un indicateur donne la direction et la distance. Prends-le avec le bouton à proximité ou B. Le réservoir autorise 30 accroches réussies. Ramasser une bonbonne dans une maison le remplit à 30.

En paysage, déplace l’exploratrice avec le joystick. Touche le point où tu veux accrocher le câble. Un glissement oriente la caméra. Le bouton **Grappin** tire au centre du viseur. En vol, le joystick infléchit la trajectoire, un nouveau tir change l’accroche et **Sauter** libère le câble. La portée est de 54 mètres. **Gaz / Course** ou Maj active la propulsion et permet d’atteindre 45 m/s en vol.

Les Titans courent s’ils te voient. Les portes en bois s’ouvrent à ton approche. En solo, le bouton contextuel permet aussi de les ouvrir ou de les fermer manuellement. Les escaliers de certaines maisons débouchent sur un étage et un balcon. Pour vaincre un Titan, arrive derrière lui, accroche son dos et attends que le bouton **Épée** apparaisse à la nuque. Il faut déclencher la frappe avant qu’il te décroche. De face, il peut te saisir pendant l’approche.

Touche **POV** à côté du plein écran pour voir à hauteur des yeux. Le même bouton rétablit la vue derrière l’exploratrice, y compris pendant un trajet au grappin. Le choix est mémorisé sur l’appareil.

**Plein écran** est disponible à l’accueil, en partie et dans la pause. Au clavier, déplace-toi avec ZQSD, WASD ou les flèches. R dégaine ou rengaine les deux lames, E tire le grappin, F utilise l’épée à la nuque, Espace saute ou décroche, Maj active la course. P ou Échap met le jeu en pause.

Les parties durent dix minutes et proposent 36 œufs : 22 classiques à 10 points, 8 rares à 25, 4 dorés à 50 et 2 légendaires à 100. Total maximal : 820. Les emplacements changent parmi les rues et les toits. Les scores restent dans le navigateur et sur l’appareil utilisés.

La cité fortifiée s’étend sur 622 mètres de côté. Ses sept quartiers comptent 1 029 maisons, dont 332 à étage et 703 avec balcon. Les parcelles suivent des rues courbes et les quartiers hauts dominent le marché de 25 mètres. Les escaliers militaires au nord et au sud conduisent au chemin de ronde à 41 mètres de hauteur.

Au marché, approche-toi de la poule, touche son nom puis **Attraper la poule**. Le même bouton permet de la lancer. Au clavier, C ouvre les interactions. Approche-toi d’un éclaireur en cape verte pour former une escouade de quatre soldats. Une autre joueuse peut donner des ordres à sa propre escouade. Le bouton **Parler** affiche les répliques en français. La lecture à voix haute dépend des voix disponibles sur l’appareil.

[Extension de la cité, essais et limites](docs/CITE.md)

Dix Titans de 3 à 15 mètres ont chacun une morphologie, une allure et une vitesse de poursuite. Selon le profil, ils accélèrent jusqu’à 8,2 à 12 m/s. L’exploratrice sprinte à 6,4 m/s. Une poursuite peut se terminer dans un refuge ou dans la main du Titan. Pendant la capture, il serre les doigts, soulève l’exploratrice et la porte à sa bouche. Le réglage **Capture intense**, activé par défaut, ajoute du sang stylisé et renforce le son de l’impact. **Caméra stable** atténue les secousses et le roulis en vol.


## Jouer à deux

Les deux tablettes ouvrent le même mode. Sur la première, choisir **Créer** et communiquer le code privé de dix caractères. Sur la seconde, choisir **Rejoindre** et saisir ce code. La version GitHub Pages utilise PeerJS 1.5.5 (MIT) pour établir la liaison WebRTC. Le courtage des invitations exige une connexion Internet. Le réseau doit permettre une connexion WebRTC entre partenaires.

En **Humain contre humain**, chaque personne trouve son propre harnais et gère son gaz. Le premier décès met fin à la chasse. À dix minutes, le total de points départage les survivants, avec match nul à égalité. Les deux joueurs voient les mêmes œufs, habitants, maisons et Titans.

En **Titan contre humain**, le géant est le seul Titan. Le joystick oriente ses déplacements, **Courir** accélère, **Attraper** tente une saisie. **Frapper le sol**, **Briser la maison**, **Observer** et **POV** complètent ses commandes. Une attaque réussie à la nuque l’étourdit temporairement. Une capture définitive lui donne la victoire. Si le temps expire, l’humain gagne. La capture multijoueur est non graphique.

Le bouton **À deux sur cet écran** conserve le duel à deux joysticks. Pour un réseau privé, le serveur Python inclus sert le jeu et un transport indépendant de WebRTC. Lancer `python3 tools/serve_lan.py` et ouvrir l’adresse locale du serveur sur le port 8765 sur les deux appareils. Ce serveur délivre des codes de huit caractères.

## Lancement Android

L’icône lance `launch.html`. Le lanceur vérifie la mise à jour et ouvre le jeu en mode léger sur Android. Ce mode charge quatre Titans en solo et réduit le coût des ombres. Après une première préparation complète en ligne, le démarrage fonctionne aussi hors connexion. Le rendu 3D nécessite WebGL 2.

## Publication sur GitHub Pages

Le code du jeu se trouve sur la branche `main`. GitHub Pages sert la racine de la branche `gh-pages`. Pour publier une mise à jour, valider le jeu sur `main`, puis avancer `gh-pages` jusqu’au commit validé. Le fichier `.nojekyll` permet de servir les fichiers statiques directement.

## Développement

Node 20+ pour les tests logiques, Python 3 pour un serveur statique ou les scripts de préparation. Le jeu publié ne nécessite ni Node, ni Python, ni installation chez les joueuses.

```sh
python3 -m http.server 8765
node --test tests/*.test.js
python3 tools/build_offline.py
```

Ne pas ouvrir `index.html` directement depuis le système de fichiers : les modules et modèles se chargent via HTTP/HTTPS. Le service worker est désactivé sur localhost en développement, sauf avec `?offline`.

## Tablette

Sur iPad, ouvrir le jeu dans Safari et choisir **Partager → Sur l’écran d’accueil**. Sur Android, ouvrir le menu de Chrome et choisir **Installer l’application** ou **Ajouter à l’écran d’accueil**. L’application se lance en mode autonome ; l’orientation et le plein écran restent soumis aux règles du navigateur. Laisser la première préparation hors ligne se terminer avec une connexion active avant d’essayer en mode avion.

## Documents

`docs/ARCHITECTURE.md` décrit les modules et les évolutions. `docs/ASSETS.md` documente les ressources et leurs licences. Les essais de la version 2.0, les mesures et les conditions matérielles figurent dans `docs/TESTS.md`. La direction artistique et les références visuelles figurent dans `docs/ART_DIRECTION.md`.
