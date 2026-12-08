# Décision 0015 — Plein écran natif avec mode de secours

## Statut

Implémentée dans l’interface ; validation interactive dans les navigateurs et le paquet Electron encore requise.

## Décision

Le bouton « Plein écran » tente d’abord l’API native du navigateur ou d’Electron. Si cette API est absente ou refusée, l’interface active un mode plein écran intégré qui occupe toute la fenêtre et conserve le flux vidéo visible. Le double-clic sur l’image utilise le même parcours.

## Motif

Les permissions et capacités de plein écran diffèrent entre Firefox, les autres navigateurs et l’enveloppe Electron. Une erreur silencieuse rendait le flux difficile à consulter, alors que la vidéo fonctionnait correctement.

## Impact

Le partage vidéo n’est pas interrompu lorsque le plein écran natif est indisponible. L’utilisateur dispose toujours d’un bouton pour entrer et sortir du mode plein écran. Cette amélioration ne modifie ni le protocole LAN ni le contenu du flux.
