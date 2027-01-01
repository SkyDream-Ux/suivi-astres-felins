# Suivi Astres Félins

Version actuelle : **1.3.0**, publiée sur `main` le 1er janvier 2027.

Application web portable (PWA) de suivi pour la chatterie Astres Félins.

## À quoi ça sert
- Suivre les chats de l'élevage : identité, santé, reproduction
- Suivre les portées : naissance, chatons, réservations, départs
- Ne pas rater les rendez-vous vétérinaires et les rappels
- Suivre l'état des pièces de l'élevage (planning de nettoyage, température, ..)
- Tenir les registres réglementaires : entrées et sorties, suivi sanitaire
- Partager les mêmes données entre les téléphones de l'élevage

## Fonctionnalités
- [X] Liste des chats avec fiche détaillée
- [X] Ajout, modification, suppression d'un chat
- [X] Ajout, modification, suppression d'une pièce
- [X] Portées et chatons rattachés à leur mère
- [X] Déclarer une portée avec numéro manuel
- [X] Statuts des chatons en couleur : libre, réservé, vendu, gardé par l'élevage
- [X] Fiche par chaton : identité, soins, relevés de poids et courbe
- [X] Promotion d'un chaton gardé, en reproducteur ou en compagnie, grisé dans sa portée
- [X] Statut compagnie dans la création d'un chat
- [X] Rendez-vous véto avec dates et rappels
- [X] Calendrier des soins : chats et chatons, en retard, aujourd'hui, faits
- [X] Planifier un soin depuis la fiche d'un chat ou d'un chaton
- [X] Soins en listes repliables dans les fiches
- [X] Les chatons vendus, réservés ou promus ne reçoivent plus les soins « tous les chats »
- [X] Relevé pondéral par chaton / chat (courbe)
- [X] Relevé des températures par pièce (courbe, cible)
- [X] Planning de nettoyage par pièce
- [X] Exports PDF : listes et fiches chats, chatons, pièces, courbes comprises
- [X] Recherche dans les chats, portées et pièces
- [X] Filtre Femelles / Mâles sur la page des chats
- [X] Sauvegarde et restauration des données (JSON)
- [X] Paramètres de l'élevage : nom, contact, vétérinaire avec appel et e-mail depuis le menu
- [X] Tableau de bord en accueil : alertes, aujourd'hui, chiffres clés, alertes cliquables vers la validation de l'acte
- [X] Affichage grand écran : menu fixe, colonnes, survols souris
- [X] Bouton précédent du téléphone : retour à l'écran précédent
- [X] Notifications locales du matin quand il y a des alertes
- [X] Agenda mensuel avec filtre par jour, nettoyage visible dans l'agenda, changement de mois au glissement horizontal
- [X] Grille d'actions des fiches, planifier un soin depuis les fiches chats
- [X] Hygrométrie des pièces, relevée avec la température
- [X] Collier de couleur optionnel pour les chatons de même couleur
- [X] Père choisi parmi les reproducteurs ou saisi avec son élevage d'origine
- [X] Numéro de puce des chats et chatons, parents du chat promu
- [X] Âge en jours, semaines, mois, années selon l'âge réel
- [X] Boutons stylisés, suppressions en croix rouge
- [X] Icônes mâle et femelle, bandeau de titre ancré
- [X] Échelles des deux côtés sur le graphique température-hygrométrie, filtre de période 7 jours, 30 jours, tout ou personnalisée
- [X] Différences entre relevés de poids, bilans 7 jours, 30 jours ou personnalisé, affichage en kg au-delà de 999 g
- [X] Comparaison de deux courbes de poids en mode âge, jours depuis la naissance
- [X] Bilans et comparaison dans une zone repliable « Générer un bilan »
- [X] Alertes de pesée réglables, bloc « Pesées à faire » dans le tableau de bord, lignes cliquables vers la fiche
- [X] Registre des entrées et sorties : naissances et ventes automatiques, mouvements manuels, alerte si coordonnées du tiers incomplètes, export PDF paysage — mentions complètes : race, généalogie des naissances, statut reproducteur, coordonnées du tiers
- [X] Archivage d'un chat depuis sa fiche : décès, vente ou don, écran Archive, désarchivage possible
- [X] Registre de suivi sanitaire : événements manuels, soins marqués faits au calendrier entrés automatiquement, export PDF paysage
- [X] Archivage semestriel des registres : version numérotée et datée, lignes verrouillées 🔒, corrections par ligne séparée avec motif, alerte au tableau de bord à l'échéance (semestres fixes janvier et juillet)
- [X] Numéro de version de l'app, affiché dans les Paramètres, journal ci-dessous
- [X] Fenêtres de confirmation, d'information et de saisie dans l'app, aucun popup du navigateur
- [X] Listes d'animaux des registres limitées aux présents, archivés sur demande
- [X] Cadre Administration bleu au tableau de bord pour l'archivage semestriel
- [X] Synchronisation Google Drive : sauvegarde automatique dans un dossier dédié, récupération de la version la plus récente à l'ouverture, renouvellement silencieux du jeton, alerte au tableau de bord si une reconnexion est nécessaire

## Refonte UX
- [X] Menu hamburger latéral avec animation glisser
- [X] Formulaires cachés, ouverts par un bouton à côté du titre
- [X] Ajout de chaton repliable dans chaque portée

## Versions

Numérotation : majeure.mineure.correctif. La mineure augmente à chaque fonctionnalité, le correctif à chaque correction de bug, la majeure pour un changement profond. La version est affichée dans les Paramètres de l'app et sert aussi de nom au cache du service worker.

- **1.3.0** — 1er janvier 2027 : les alertes d'archivage semestriel quittent le cadre Alertes pour un cadre Administration bleu au tableau de bord, visible seulement quand un archivage est dû, liens conservés.
- **1.2.0** — 1er janvier 2027 : les listes d'animaux des deux registres ne montrent que les animaux présents, une case « afficher aussi les animaux archivés » les fait apparaître au besoin ; la comparaison des courbes de poids ne propose plus les archivés.
- **1.1.0** — 1er janvier 2027 : toutes les confirmations, informations et saisies passent par des fenêtres de l'app, plus aucun popup du navigateur (suppressions, promotion, puce, archivage des chats, import de sauvegarde, synchronisation).
- **1.0.4** — 1er janvier 2027 : le PDF d'archivage des deux registres ressort en tableau, l'en-tête numéroté ne mange plus le tableau.
- **1.0.3** — 1er janvier 2027 : confirmation d'archivage dans l'app plutôt que boîte du navigateur, pour que l'onglet du PDF s'ouvre au clic sans être bloqué ni masquer la confirmation.
- **1.0.2** — 1er janvier 2027 : à l'archivage, l'onglet du PDF s'ouvre au clic comme les autres exports, avant les confirmations, pour ne plus être bloqué comme un popup.
- **1.0.1** — 1er janvier 2027 : correction de l'en-tête de tableau des exports PDF des deux registres, perdu lors du refactoring de l'archivage.
- **1.0.0** — 1er janvier 2027 : première version numérotée. Archivage semestriel des registres (entrées-sorties et sanitaire) selon le cahier des charges validé : versions numérotées et datées, verrouillage des lignes, lignes de correction, alerte d'échéance au tableau de bord. Mentions obligatoires du registre complétées, agenda au glissement, alertes et bloc Aujourd'hui cliquables.

## Organisation du code
- `main` : version stable, publiée sur GitHub Pages, utilisée au quotidien
- `dev` : développement, testé en local après `git pull`, fusionné dans `main` après validation
- Les données vivent sur l'appareil et, si la synchronisation est connectée, dans le dossier « Suivi Astres Félins - sauvegarde » du Google Drive de l'élevage

## Idées pour la suite
- [ ] Historique des soins par animal en PDF (à donner au vétérinaire ou à l'adoptant)
- [ ] Suivi des chaleurs et saillies, date de mise bas estimée
- [ ] Photos des chats et chatons dans les fiches
- [X] Synchronisation entre téléphones
- [X] Afficher un réel agenda dans le calendrier
