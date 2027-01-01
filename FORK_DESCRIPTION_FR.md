# History Explorer Card (fork Cook23) — ce qu'il apporte

Ce fork est parti de la version 1.0.54 de [SpangleLabs/history-explorer-card](https://github.com/SpangleLabs/history-explorer-card). Il a été réécrit depuis : la même idée — explorer l'historique de n'importe quelle entité, sur n'importe quelle durée —, mais presque un autre produit. Votre YAML fonctionne toujours.

Pour l'utiliser : [README.md](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README.md) ; tous les détails : [README_Full.md](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md) (en anglais).

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/hero.png" alt="La carte : deux températures, la pression et une chronologie sur un jour" width="924">

## En un coup d'œil

Les deux cartes essayées côte à côte dans un vrai Home Assistant (2026.11) :

| | 1.0.54 | Ce fork |
|---|---|---|
| **Ouvrir 3 mois** | rien pendant 4,5 s | premières courbes en 0,4 s |
| **Un pic court, vu sur une semaine** | peut être perdu : deux charges de voiture de 17 et 14 kW dessinées sous 3 kW | affiché |
| **Des °C et des W sur un graphe** | un seul axe : la température est une ligne plate à 0 | deux axes Y |
| **Les nouvelles valeurs** | au chargement suivant, sauf si on l'active | en direct, les courbes avancent |
| **Modifier une courbe** | dans le YAML | dans son menu, sur la carte |
| **Les entités ajoutées depuis la carte** | sur ce navigateur seulement | sur tous vos appareils |
| **Deux doigts sur un graphe** | rien | zoom et déplacement |
| **La plus longue durée** | 1 an | 10 ans |
| **La fenêtre d'historique de Home Assistant** | n'est plus remplacée | remplacée |
| **Une entité absente au chargement de la page** | aucun graphe | les autres graphes affichés |

## Rapide

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/performance.png" alt="Ouvrir 3 mois d'historique : premières courbes 10 fois plus tôt, plus long blocage de la page 16 fois plus court" width="800">

Les mêmes 20 graphes et 42 entités, en secondes (1.0.54 → ce fork, médiane de 5 passages). Les données : celles d'une vraie maison, ses capteurs rendus aussi bavards que des capteurs non filtrés (une puissance toutes les 10 s), avec les 10 jours d'historique par défaut de Home Assistant :

| Durée affichée | Premières courbes | Écran complet | Tous les graphes complets | Plus long blocage |
|---|---|---|---|---|
| **1 jour** | 1,1 → 0,46 | 1,1 → 0,78 | 1,1 → 3,6 | 0,45 → 0,14 |
| **1 semaine** | 3,4 → 0,45 | 3,4 → 1,4 | 3,4 → 1,9 | 1,6 → 0,13 |
| **3 mois** | 4,5 → 0,43 | 5,9 → 1,2 | 5,9 → 2,3 | 2,1 → 0,13 |
| **1 an** | 4,6 → 0,45 | 8,1 → 1,8 | 8,1 → 6,4 | 2,2 → 0,14 |

- **D'abord ce que vous regardez** — les graphes à l'écran avant les autres : sur 1 jour, ceux plus bas dans la page arrivent plus tard qu'avec la 1.0.54
- **Des déplacements fluides** — sur une semaine, le plus long arrêt pendant un glisser : 0,07 s au lieu de 0,74 s
- **Moins de mémoire** — 92 Mo au lieu de 238 Mo avec 3 mois affichés
- **Des capteurs calmes** — filtrés, 10 fois moins de valeurs (par [Lowpass DT](https://github.com/Cook23/lowpass_dt), par exemple) : sur 1 jour, les deux cartes affichent l'écran en 0,4 à 0,6 s, la 1.0.54 un peu plus tôt ; sur 3 mois, les premières courbes arrivent toujours 10 fois plus tôt
- **Seulement ce que l'écran peut montrer** — l'historique, ou les statistiques de 5 minutes, d'une heure ou d'un jour, selon la durée ; ce qui est à côté est chargé d'avance

📖 [Long term statistics](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#long-term-statistics) · [Data decimation](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#data-decimation)

## Ajouter des entités

- **Un sélecteur avec recherche** — par type de donnée, appareil, puis entité, chacune avec sa valeur actuelle ; tout au clavier aussi
- **Attributs** — la consigne d'un thermostat, le vent ou les prévisions d'une météo…, affichés comme une entité
- **Type d'affichage** — ligne, barres, flèches de direction ou chronologie, le plus adapté présélectionné
- **Enregistrée ou non** — une icône le dit pour chaque entité
- **Entités non enregistrées** — dessinées quand même en direct, leurs valeurs gardées 10 jours sur votre appareil

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/adding-entities.png" alt="Ajouter une entité : son type, son appareil, l'entité" width="600">

📖 [Adding entities](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#adding-entities) · [Entities not recorded](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#entities-not-recorded)

## Menus et gestes

- **Un menu par courbe, par graphe et pour la carte** — un appui long ou un clic droit : type d'affichage, couleur, remplissage, points, épaisseur, axe Y, infobulle, export…
- **Rien n'exige un glisser** — chaque action d'un geste est aussi dans un menu, *Couper* et *Coller* compris
- **Souris, doigt et stylet** — deux doigts zooment et déplacent ; un balayage vers le haut ou le bas fait toujours défiler la page
- **Cadre élastique** — tracé sur un graphe, il zoome le temps, l'axe Y ou les deux
- **Réglages de précision** — pour une main moins sûre

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/menu-curve.png" alt="Le menu d'une courbe" width="600">

📖 [Menus](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#menus) · [Interactive navigation](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#interactive-navigation) · [Gesture settings](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#gesture-settings)

## Organiser les graphes

- **Glisser** — une étiquette pour réordonner les courbes ou en passer une dans un autre graphe, une poignée pour réordonner les graphes
- **Double-clic** — sur une étiquette, sort la courbe dans son propre graphe
- **Graphes liés** — déplacés d'un bloc, leurs tracés alignés
- **Barres et courbes** sur le même graphe
- **Graphes alignés** — sur une carte large, tous leurs tracés des deux côtés

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/drag-label.png" alt="Une courbe glissée par son étiquette vers un autre graphe" width="600">

📖 [Interactive graph management](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#interactive-graph-management) · [Linked graphs](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#linked-graphs)

## Axe Y

- **Deux axes Y** — deux unités sur un graphe, ou une courbe beaucoup plus petite sur son propre axe, avec des graduations qui correspondent
- **Échelle automatique** — stable : le bruit d'une heure calme ne remplit pas le graphe, un pic tout proche est pris en compte
- **À la main** — glissé, zoomé, verrouillé par son cadenas
- **Bornes** — fixes ou souples (`~0`), une plage minimale, une échelle logarithmique
- **Des valeurs faciles à lire** — 4 chiffres significatifs, W ou kW selon leur taille, dans votre format de nombres

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/two-y-axes.png" alt="Un graphe avec deux axes Y" width="600">

📖 [Y axis scaling](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#y-axis-scaling) · [Two Y axes](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#two-y-axes) · [How a value is written](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#3-how-its-written)

## Courbes et couleurs

- **Ligne intelligente** — un capteur silencieux dessiné en ligne plate tiretée, pas en pente qui n'a jamais existé
- **De vrais minimums et maximums** — dans l'infobulle et en bande autour de la courbe, quel que soit le zoom
- **Angles** — une direction du vent dessinée sans saut à 0/360, ses flèches aussi longues que le vent est fort
- **Cinq interpolations** — celle par défaut ne dépasse jamais les valeurs
- **Agrégation** — un point par heure, par jour… : moyenne, médiane, somme, maximum…
- **Couleurs changeantes** — par seuils, ou d'après une autre entité (chauffe en rouge, froid en bleu)
- **Couleurs automatiques** — selon ce que mesure une courbe, selon ce que dit un état ; chacune réglable

📖 [Line appearance](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#line-appearance) · [Colors of curves and bars](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#colors-of-curves-and-bars) · [Aggregation](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#aggregation)

## Infobulle et temps réel

- **Infobulle** — pour les courbes au choix, la plus proche ou toutes ; elle suit le pointeur et ne montre que de vraies valeurs, avec leur source
- **Ligne de curseur** — sur un graphe, ou sur tous en même temps
- **Temps réel** — la fenêtre suit le présent ; l'heure est celle de votre profil Home Assistant

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/tooltip.png" alt="L'infobulle, à la valeur pointée" width="600">

📖 [Tooltip](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#tooltip) · [The cursor line](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#the-cursor-line) · [The clock](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#the-clock)

## Gardé et synchronisé

- **Entre appareils** — ce que vous ajoutez et changez depuis la carte suit votre compte Home Assistant
- **Sur cet appareil seulement** — ce qui relève du confort de lecture, comme une courbe masquée
- **Graphes du YAML** — retour à leur YAML à chaque rafraîchissement, sauf si vous autorisez la carte à garder les changements

📖 [What is kept, and where](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#what-is-kept-and-where)

## Export, import, réinitialisation

- **CSV** — l'historique, les statistiques, les mesures en direct ou la liste des entités, de la carte, d'un graphe ou d'une courbe
- **YAML** — la carte exportée avec vos choix, un fichier YAML importé
- **Réinitialiser** — retour au YAML, vos ajouts gardés ou non

<img src="https://github.com/Cook23/history-explorer-card/raw/v1.3-dev/images/screenshots/menu-export.png" alt="Le menu Exporter" width="485">

📖 [Exporting data as CSV](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#exporting-data-as-csv) · [Exporting the configuration as YAML](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#exporting-the-configuration-as-yaml)

## À la place d'autres cartes

- **mini-graph-card** — son YAML fonctionne : changez son `type`, et ajoutez `look: mini` pour garder son aspect
- **La fenêtre d'historique de Home Assistant** — remplacée par cette carte, si vous l'activez
- **Cartes étroites** — lisibles dès 168 px de large

📖 [mini-graph-card compatibility](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#mini-graph-card-compatibility) · [Info panel](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#info-panel--replacing-the-ha-more-info-popup)

## Options

- **À tous les niveaux** — la carte, `entityOptions`, un graphe ou une entité : la plus précise l'emporte
- **Par motif** — `entityOptions` pour `sensor.*_power`
- **Une erreur dans le YAML** — dite dans la console, sans casser la carte

📖 [The same options at every level](https://github.com/Cook23/history-explorer-card/blob/v1.3-dev/README_Full.md#the-same-options-at-every-level)
