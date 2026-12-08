# Correction visuelle 0.2.1 — 3 décembre 2026

Les captures utilisateur de la version 0.2.0 montraient un titre comprimé par les colonnes implicites de la grille, un bouton de diffusion étiré, une barre de fenêtre décorative en double et des numéros d’aide mal alignés.

## Corrections

- Réserver les deux colonnes du haut au titre et au bouton, puis donner toute la largeur aux contrôles suivants.
- Supprimer la fausse barre de fenêtre et conserver les contrôles natifs Windows. Masquer le menu Electron par défaut ; la touche Alt permet de le retrouver.
- Réduire les textes de présentation et déplacer l’aide au jumelage dans un volet dépliable.
- Afficher le nombre réel de participants découverts, sans affirmer que le flux vidéo ou le réseau entre pairs est validé.
- Permettre le repli des actions des participants et des panneaux sur les petites fenêtres.
- Corriger le centrage des chiffres de l’aide et rendre le lien Diagnostic fonctionnel.
- Afficher la version dans le titre de fenêtre et les événements browser-ready.

## Vérification

La commande `.\node_modules\.bin\electron.cmd test/visual-layout.cjs` rend des participants fictifs sans démarrer de capture ni de découverte réseau. Elle vérifie cinq largeurs (1440, 1024, 900, 680 et 390 pixels CSS), l’absence de débordement horizontal, la largeur du titre, celle du bouton principal et le centrage CSS des numéros. Les captures sont enregistrées dans `work/ui-review/` et inspectées visuellement.

Cette vérification porte sur la disposition. Elle ne valide ni le transfert vidéo inter-PC ni une installation réelle Windows. Le parcours diffusion, demande, acceptation, réception et plein écran devra être retesté sur les deux installations 0.2.1.
