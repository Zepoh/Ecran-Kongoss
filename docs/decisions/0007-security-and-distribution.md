# Décision 0007 — Sécurité et distribution desktop

## Statut

Validée comme cadre de travail et orientation d’expérimentation.

## Décisions

- La sécurité devient un critère de sortie avant toute alpha distribuable.
- La première distribution Windows sera expérimentée avec Electron.
- Le protocole LAN/WebRTC reste indépendant de l’OS afin de préserver l’interopérabilité Linux et Windows.
- Le PoC est considéré comme une preuve fonctionnelle, mais pas comme une version suffisamment reproductible ou sécurisée pour des utilisateurs externes.

## Conséquences

Le prochain travail doit traiter l’exposition des API, l’authentification ou le jumelage des pairs, le consentement, les règles pare-feu, l’intégrité des mises à jour et la sélection automatique de l’interface réseau.

Electron facilite la réutilisation du socle actuel et la capture WebRTC. Sa consommation mémoire devra être mesurée avant une décision de long terme, avec comparaison éventuelle à Tauri.
