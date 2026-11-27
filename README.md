# TITAN EGG HUNT

Aventure 3D originale à la troisième personne, conçue pour tablette en paysage. Projet indépendant de ChatGPT Sites. Aucun backend, aucune API payante, aucune inscription, aucun achat intégré. Le code est modulaire et toutes les ressources du jeu sont locales.

**État du 26 novembre 2026 : jeu construit et essais locaux effectués ; publication GitHub Pages encore en attente. Ne pas présenter la mission comme terminée tant que l’adresse publique n’est pas créée et testée.** Le dépôt GitHub demandé et son hébergement ne sont pas encore créés : le connecteur GitHub ne possède pas cette opération et le navigateur n’est pas authentifié.

## Jouer

Joystick à gauche, glisser à droite pour la caméra, boutons saut, course et grappin. Clavier : ZQSD/WASD/flèches, Espace pour sauter, Maj pour courir, E pour le grappin, P/Échap pour la pause. La souris s’utilise par glissement dans la partie droite de l’écran.

Les parties durent 180 secondes et proposent 36 œufs : 22 classiques à 10 points, 8 rares à 25, 4 dorés à 50 et 2 légendaires à 100. Total maximal : 820. Les emplacements changent parmi les rues et les toits. Les scores restent dans le navigateur et sur l’appareil utilisés.

La ville comprend vingt maisons à colombages détaillées, un marché, une fontaine, des cours, une enceinte et ses tours. Les deux exploratrices utilisent des maillages humains articulés, habillés et animés. Les quatre géants de 5,8 à 14,5 m dérivent d’un même humain CC0, avec des déformations originales du visage et du corps, et des différences de tête, peau et cheveux. La scène de capture utilise une approche du bras, une saisie et un mouvement vers le visage ; elle coupe au noir avant toute dévoration. Aucun sang.

## Hébergement prévu

Créer le dépôt public `titan-egg-hunt` dans le compte GitHub du propriétaire, publier la branche `main` depuis la racine dans **Settings → Pages**. `.nojekyll` permet la publication statique directe. Aucune construction distante n’est nécessaire. Le manifeste, les scripts et les ressources utilisent des chemins relatifs afin de fonctionner sous un sous-répertoire GitHub Pages.

Aucune adresse publique ne doit être annoncée comme opérationnelle avant un contrôle HTTP et une ouverture dans le navigateur. Après publication, renseigner ici les adresses constatées.

## Développement

Node 20+ pour les tests logiques, Python 3 pour un serveur statique ou les scripts de préparation. Le jeu publié ne nécessite ni Node, ni Python, ni installation chez les joueuses.

```sh
python3 -m http.server 8765
node --test tests/*.test.js
python3 tools/build_offline.py
```

Ne pas ouvrir `index.html` directement depuis le système de fichiers : les modules et modèles se chargent via HTTP/HTTPS. Le service worker est désactivé sur localhost en développement, sauf avec `?offline`.

## Tablette

Une fois l’adresse HTTPS publiée : sur iPad, Safari → Partager → Sur l’écran d’accueil ; sur Android, menu de Chrome → Installer l’application / Ajouter à l’écran d’accueil. L’application se lance en mode autonome ; l’orientation et le plein écran restent soumis aux règles du navigateur. Laisser la première préparation hors ligne se terminer avec une connexion active avant d’essayer en mode avion.

## Documents

`docs/ARCHITECTURE.md` décrit les modules et les évolutions. `docs/ASSETS.md` documente les ressources et leurs licences. Dix-neuf tests automatisés passent. Des parties ont été lancées dans un navigateur 3D, dont une victoire à 180 secondes, des captures et un essai sans serveur disponible. Les performances matérielles restent à mesurer sur tablette.

`docs/TESTS.md` distingue les tests exécutés des vérifications encore nécessaires. `docs/ART_DIRECTION.md` contient la direction artistique et la provenance de l’illustration.
