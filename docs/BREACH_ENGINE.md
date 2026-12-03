# Titan Egg Hunt 3.4 — Breach Engine

Ce document décrit la première livraison de la brèche. Les règles de population, les mesures et la compatibilité des parties courantes figurent dans [Titan Invasion Engine](TITAN_INVASION.md).

## Jouer

Choisir **Solo — Invasion** ou ouvrir [la partie Invasion](https://bdaguier-coder.github.io/titan-egg-hunt/?mode=invasion). On commence près de la muraille nord, avec le harnais et 30 tirs. On peut continuer à récolter les 36 œufs, se mettre à couvert, attaquer les Titans et survivre jusqu’au signal. Les résultats d’Invasion sont propres à la partie. Le classement local reste celui de Survie.

[Le test rapide](https://bdaguier-coder.github.io/titan-egg-hunt/?mode=breach-test&diagnostics=1) lance la séquence directement. Depuis [les diagnostics](https://bdaguier-coder.github.io/titan-egg-hunt/?diagnostics=1), on peut aussi démarrer une partie solo puis toucher **Tester l’invasion**. La caméra suit le franchissement puis la première capture. Le premier Titan vise un habitant dans l’avenue. La caméra revient au joueur après le plan. Pendant ce test, le joueur reste libre de se déplacer et les Titans le laissent observer. La protection est propre au test.

Dans **Paramètres → Capture intense**, on peut atténuer ou accentuer la morsure. Le réglage standard montre la saisie, le débattement, la mâchoire et l’issue, avec un son atténué. Le réglage intense ajoute des projections stylisées et renforce le son. La simulation et le sort des habitants suivent les mêmes règles.

## Brèche et progression des Titans

La portion centrale du mur, le chemin de ronde correspondant, la porte et l’escalier nord passent à leur variante ouverte au début du scénario. Les pans restants et les plus gros gravats gardent une collision. Une ouverture de 24 m au sol avant les gravats relie l’avenue à la zone extérieure. L’escalier sud reste accessible. La géométrie, les rayons de visée et les collisions utilisent le même état. À chaque départ, les grilles de navigation sont invalidées. Les modes Survie et à deux retrouvent la variante fermée.

Les Titans partent de l’extérieur et suivent deux points d’approche au travers de l’ouverture. Ils reprennent ensuite les comportements de recherche, de poursuite et d’attaque existants. La première vague utilise cinq Titans sur le profil de secours et en rendu logiciel, jusqu’à onze sur ordinateur, puis une vague de renfort peut arriver après sept secondes. Le scénario peut engager jusqu’à sept Titans en rendu logiciel ou en mode de secours, onze sur mobile et seize sur ordinateur. Hors test, les renforts sont espacés ou différés lorsque la cadence baisse. Les Titans déjà engagés restent dans la simulation. Les squelettes et les quatre niveaux de détail viennent de Titan Factory.

## Habitants et éclaireurs

La foule fuit par l’avenue, se regroupe vers des points de repli, change d’itinéraire en cas de blocage et cherche des refuges. Un témoin qui voit la saisie ou la morsure change de trajet et peut crier. La panique combine une animation de course, des cris localisés et des mouvements vers les rues ou les maisons.

Après une saisie validée par la portée et la visibilité, le Titan lève l’habitant avec la main animée. Trois variantes mettent l’accent sur les bras, les jambes ou le torse. La tête et la mâchoire s’animent quand la scène est proche. L’habitant reste visible pendant la morsure et son mode passe ensuite à victime. Si un Titan est étourdi ou abattu avant l’issue, l’habitant est relâché et peut reprendre sa fuite après être retombé.

Des éclaireurs engagent ou distraient les Titans, y compris pendant une saisie. D’autres accompagnent les habitants en fuite. Ils se replient s’ils sont débordés. Les habitants trouvent leur propre refuge. L’escorte ne garantit pas une évacuation réussie.

## Vérification

```bash
npm test
python3 tools/verify_assets.py
CHROME_BIN=/chemin/vers/chromium python3 tools/check_breach.py --output /tmp/breach
CHROME_BIN=/chemin/vers/chromium python3 tools/check_living_city.py
```

Le test Invasion lance Survie puis Invasion depuis le menu, vérifie les collisions et la visibilité de la brèche dans les deux états, puis suit l’entrée, les fuites, la montée du corps, le débattement, la morsure et un sauvetage. Il vérifie aussi le harnais de départ, le bouton de test rapide, la remise à zéro et le retour à Survie. Les mesures comparent le départ de Survie avec le test Invasion. Le contenu à l’écran et les distances de caméra diffèrent entre les deux parcours.

### Résultats de la séquence

Sur Chromium, le scénario a confirmé sept franchissements, jusqu’à dix-huit habitants en fuite, quatre éclaireurs actifs simultanément, un habitant mangé et un habitant libéré. La victime suivie a été soulevée de 10,1 m. La main s’est approchée à moins de 50 cm de l’ancrage de la bouche.

| Parcours sous SwiftShader | Images/s médianes | Triangles médians | Appels de rendu médians |
| --- | ---: | ---: | ---: |
| Départ Survie | 5,0 | 183 940 | 188 |
| Test rapide Invasion | 8,6 | 143 830 | 73 |

Le tampon de rendu mesurait 691 × 424 pixels pour une fenêtre de 960 × 590. Le test rapide impose l’arrivée des renforts pour rendre la séquence vérifiable. Les chiffres ci-dessus décrivent ce rendu logiciel à basse cadence. [Mesures brutes](breach/mesures.json)

[Franchissement](breach/01-franchissement.jpg) · [Panique](breach/02-panique.jpg) · [Débattement](breach/03-debattement.jpg) · [Mâchoire](breach/04-machoire.jpg) · [Issue](breach/05-issue.jpg)

## Limites

Les parties à deux conservent leurs règles actuelles. La brèche se charge déjà ouverte au démarrage d’Invasion. Les couloirs d’entrée guident chaque vague. La défense civile repose sur des états de fuite et des obstacles du décor. L’habitant passe dans la bouche par une transition animée. Les modèles ne simulent ni démembrement ni mastication physique.

Le test de référence utilise Chromium avec écran tactile émulé et rendu logiciel SwiftShader. Il vérifie WebGL, la simulation et les transitions sur cet environnement. Une tablette Android et un iPad réels restent à mesurer.
