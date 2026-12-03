# Titan Invasion Engine 3.4

**Solo — Survie** démarre devant la brèche. Le joueur démarre dans l’avenue avec le harnais équipé. La caméra cadre les deux côtés de la brèche pendant l’arrivée des 18 premiers Titans. Bouger, regarder autour de soi ou utiliser une action rend immédiatement la caméra au joueur. Les habitants proches de l’ouverture fuient vers la ville, pendant que les Titans cherchent des prises accessibles. **Solo — Village** commence au Vieux-Marché, avec le harnais à trouver dans une maison du secteur et le classement local. Le radar indique la direction et la distance de la brèche et de l’écurie. La brèche s’ouvre aussi à deux. Le chemin de ronde reste accessible par l’escalier sud.

En **Humain contre humain**, le premier joueur capturé perd. Les œufs départagent les survivants au signal. En **Titan contre humain**, un joueur contrôle le Titan qui commence en ville. Les 99 autres arrivent de l’extérieur. Le Titan contrôlé peut être étourdi quatre secondes. Cette action laisse son état d’élimination et le compteur intacts. Les deux modes conservent leurs salons privés.

## Population et progression

`src/titan-population.js` compose toute la population à partir d’une graine de partie. Les identifiants restent stables tant que la partie dure. Chaque Titan possède sa position, sa santé, son état d’entrée, son apparence et son profil de perception. Une frappe à la nuque ou une élimination par un éclaireur réduit immédiatement le compteur chez l’hôte. Une frappe répétée sur le même Titan est sans effet. Une nouvelle partie réinitialise les 100 états. Les éclaireurs autonomes étourdissent les Titans. Un éclaireur peut éliminer un Titan sur ordre du joueur. Un message signale cette élimination.

`src/invasion.js` place les Titans dans des groupes échelonnés derrière la muraille. Les groupes rejoignent des couloirs à travers la brèche. Ils suivent ensuite l’avenue ou bifurquent vers différents quartiers, dont le Vieux-Marché, les Tanneries et les Hauts de la Cloche. La fréquence d’arrivée dépend du temps de jeu. En solo, 28 entités attendent en extérieur et les autres sont déjà réparties dans les sept quartiers. Le moteur de comportement réutilise la recherche de chemin, la mémoire des cibles, les refuges, les dégâts et les interactions avec les habitants. Les préférences individuelles influencent la vitesse, la poursuite, l’intérêt pour le joueur ou les cibles mobiles. Les captures proches utilisent le squelette animé. Les captures éloignées suivent la même chronologie avec des points d’ancrage calculés.

## Personnages et rendu

Les 21 morphologies originales de Titan Factory fournissent la géométrie, les profils anatomiques, les visages, les coiffures et la dentition humaine. Les individus combinent ces bases avec leur taille de 3 à 15 m, leur largeur, leur teinte, leur expression, leur cadence, leur posture et leur phase. Des personnages peuvent partager la même morphologie de base. Les ressources et leurs licences sont celles du [catalogue existant](ASSETS.md).

`src/titan-gait.js` déforme les clips de marche et de course selon la distance parcourue. Les familles comprennent les bras ouverts, les mains levées avec index et pouces tendus, la course désarticulée, arquée, à quatre appuis, le sprint, les bonds, la marche nonchalante, la course asymétrique, penchée, oscillante et changeante. Le poids de ces poses évolue progressivement avec le mouvement. Les plus proches profitent d’un verrouillage des appuis sur le terrain par cinématique inverse. Les poses éloignées utilisent une approximation articulée.

`src/titan-rendering.js` choisit jusqu’à 7 modèles détaillés en mode compact et jusqu’à 13 sur le profil élevé. Il conserve les quatre niveaux de détail de Titan Factory et alloue les squelettes près de la caméra ou d’une interaction. Les géométries distantes sont mutualisées en deux lots instanciés. Les Titans hors champ restent dans l’index spatial. Les décisions et déplacements sont espacés pour les entités les plus éloignées. Les contrôles de collision appliquent des sous-pas à la distance parcourue. La résolution dynamique existante reste active selon le profil.

## Multijoueur

`src/titan-sync.js` réplique depuis l’hôte un tableau de 100 états quantifiés par identifiant, environ huit fois par seconde au maximum. Chaque client interpole les positions et calcule le même compteur à partir des états d’élimination. Une frappe invitée passe par l’hôte, qui contrôle la proximité avant de valider la sortie du Titan. L’élimination confirmée reste acquise même si un ancien état arrive tard. Les actions de jeu et les scènes de la population conservent leurs messages dédiés. Deux appareils doivent charger la même version du protocole.

## Vérification

```sh
npm test
python3 tools/verify_assets.py
CHROME_BIN=/chemin/vers/chromium python3 tools/check_breach.py --output /tmp/invasion
CHROME_BIN=/chemin/vers/chromium python3 tools/check_living_city.py
```

Le test de la brèche couvre la collision de la muraille, le harnais, les réactions et captures des habitants, la remise à zéro, la stabilité des identifiants et les douze poses sur les squelettes. Le test de la ville couvre aussi les deux modes en réseau local, la synchronisation du compteur, les actions des éclaireurs, les refuges et le démarrage hors connexion. Le rendu logiciel Chromium mesure le comportement dans cet environnement. Les performances GPU sur tablette Android et iPad restent à mesurer.

### Résultats de la version 3.4

La séquence de validation dans Chromium a observé 38 franchissements en 18,2 secondes de jeu accéléré, 18 habitants en fuite simultanément, une victime et un sauvetage. La victime suivie a été soulevée de 8,9 m. Les douze démarches ont changé la pose du squelette. Les essais locaux à deux navigateurs ont confirmé le même compteur dans les deux modes.

Dans le test de population, la suppression d’un Titan avant l’entrée a laissé 99 individus. Les 99 ont franchi la brèche en 60 secondes simulées. Un Titan éloigné a parcouru 161 m et l’identifiant éliminé est resté dans le registre sans réapparaître. La mise à jour des Titans seule a pris 0,3 ms en médiane et 2,2 ms au 95e percentile, sur 1 000 appels avec des pas de 0,1 s. Ce relevé exclut le rendu et la mise à jour de la foule.

| Chromium 151, SwiftShader, tampon de 691 × 424 | Images/s médianes | Triangles médians | Appels de rendu médians |
| --- | ---: | ---: | ---: |
| Départ en Survie | 12,0 | 269 112 | 169 |
| Test rapide Invasion | 5,5 | 301 898 | 112 |

Le seuil de 30 images/s reste à vérifier sur tablette physique. La qualité des appuis et des poses à quatre pattes varie avec le terrain, la distance et le niveau de détail. [Mesures brutes](invasion/mesures.json)
