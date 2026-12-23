# History Explorer Card (fork Cook23) — aperçu des fonctionnalités

Ce que fait la carte, en bref. Pour l'utiliser : [README.md](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README.md) ; tous les détails : [README_Full.md](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md) (en anglais).

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/hero.png" alt="La carte : deux températures, la pression et une chronologie sur un jour" width="924">

## Ajouter des entités

- **Sélecteur avec recherche** — par type de donnée, appareil, puis entité, chacune avec sa valeur actuelle
- **Attributs** — la consigne d'un thermostat, le vent d'une météo…, affichés comme une entité
- **Type d'affichage** — ligne, barres, flèches de direction ou chronologie, le plus adapté présélectionné
- **YAML** — des graphes définis à l'avance, avec des motifs (`sensor.*power*`), et des entités ajoutées depuis la carte à côté

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/adding-entities.png" alt="Ajouter une entité : son type, son appareil, l'entité" width="600">

📖 [Adding entities](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#adding-entities)

## Organiser les graphes

- **Barres et courbes** sur le même graphe
- **Deux axes Y** — deux unités sur un graphe, ou une courbe beaucoup plus petite sur son propre axe
- **Graphes liés** — déplacés d'un bloc, leurs tracés alignés
- **Étiquettes et graphes à glisser** — pour les réordonner, ou passer une courbe dans un autre graphe
- **Mêmes unités ensemble** — les entités ajoutées d'unités compatibles (W, kW) partagent un graphe (`combineSameUnits`)

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/two-y-axes.png" alt="Un graphe avec deux axes Y" width="600">

📖 [Two Y axes](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#two-y-axes)

## Menus et gestes

- **Un menu par courbe et par graphe** — un appui long ou un clic droit
- **Rien n'exige un glisser** — chaque action d'un geste est aussi dans un menu, *Couper* et *Coller* compris
- **Souris, doigt et stylet** — un balayage vers le haut ou le bas fait toujours défiler la page
- **Axe Y** — glissé, zoomé, verrouillé par son cadenas
- **Infobulles** — pour les courbes au choix, ou pour toutes
- **Réglages de précision** — pour une main moins sûre

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/menu-curve.png" alt="Le menu d'une courbe" width="600">

📖 [Menus](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#menus)

## Courbes et couleurs

- **Ligne intelligente** — un capteur silencieux tracé par une ligne plate en pointillé, pas par une pente qui n'a jamais eu lieu
- **Angles** — une direction de vent tracée sans saut à 0/360
- **Cinq interpolations** — `monotone`, `steffen`, `makima`, `catmullrom`, `bspline`
- **Couleurs changeantes** — par seuils, ou d'après une autre entité (chauffage rouge, froid bleu)
- **Bande min/max** et un point à chaque mesure
- **Couleurs des états** — prêtes pour la plupart des domaines, chacune réglable

📖 [Colors of curves and bars](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#colors-of-curves-and-bars)

## Conservé et synchronisé

- **Entre appareils** — ce qui est ajouté et changé depuis la carte suit le compte Home Assistant
- **Sur cet appareil seulement** — ce qui est un confort de lecture, comme une courbe masquée
- **Graphes YAML** — ils reviennent à leur YAML à chaque rafraîchissement, sauf si garder les changements est permis

📖 [What is kept, and where](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#what-is-kept-and-where)

## Export, import, réinitialisation

- **CSV** — l'historique, les statistiques ou la liste des entités
- **YAML** — la carte exportée avec les choix faits dans les menus, un fichier YAML importé
- **Réinitialiser** — retour au YAML, les ajouts gardés ou non

## À la place d'autres cartes

- **mini-graph-card** — son YAML fonctionne : changer son `type`, et ajouter `look: mini` pour garder son apparence
- **Popup d'historique de Home Assistant** — remplacé par cette carte, si on l'active

## Options

- **À tous les niveaux** — la carte, `entityOptions`, un graphe ou une entité : le plus précis l'emporte
- **Une erreur dans le YAML** — signalée dans la console, sans casser la carte
