# Décision 0009 — Enveloppe desktop Electron

## Statut

Orientation technique validée pour expérimentation Windows.

## Décision

Le projet ajoute une enveloppe Electron minimale qui démarre l’agent local dans le processus desktop, ouvre l’interface sur une adresse de boucle locale et arrête proprement l’agent à la fermeture. Le protocole LAN/WebRTC et le code d’interface restent indépendants de l’enveloppe afin de préparer un paquet Linux.

## Motivations

- supprimer la dépendance utilisateur à Node.js, Git, PowerShell et `npm start` après installation ;
- réutiliser la capture WebRTC et l’interface déjà validées dans le PoC ;
- éviter les agents concurrents avec un verrou d’instance unique ;
- contrôler le cycle de vie du serveur local ;
- conserver les profils et logs dans les répertoires utilisateur.

## Limites

Cette première enveloppe source a produit un installateur NSIS et l’exécutable empaqueté a démarré l’agent local lors d’un test contrôlé. Elle ne constitue pas encore un installateur final : les règles pare-feu doivent être intégrées au parcours d’installation et l’installateur doit être signé. La consommation mémoire doit être mesurée avant toute décision de long terme.

L’audit des dépendances de production est propre. La chaîne de build Electron contient encore six alertes modérées transitives liées à `electron-builder` et `minimatch` ; elles doivent être résolues ou justifiées avant publication.
