# Décision 0003 — Journalisation locale des activités

## Statut

Validée pour le PoC Windows–Windows.

## Décision

Écran-Kongoss enregistre localement les activités de chaque instance, aussi bien lorsque le PC émet un écran que lorsqu’il en reçoit un. Les logs sont conservés au format JSONL, copiables depuis l’interface, et supprimés automatiquement après 24 heures.

## Contenu enregistré

- démarrage et arrêt de l’agent ;
- découverte et expiration des participants ;
- demandes de partage acceptées ou refusées ;
- démarrage et arrêt de la capture ;
- signalisation, états ICE et états WebRTC ;
- première image affichée, erreurs de lecture et échecs de session ;
- mesures périodiques de qualité observées par le récepteur : RTT, débit, pertes, résolution et images perdues.

Chaque événement contient une date, une source (`agent` ou `browser`), le rôle lorsque l’interface le connaît, l’identifiant de session et des détails limités.

## Limites et confidentialité

Les images, le contenu vidéo, les SDP complets et les mots de passe ne sont pas enregistrés. Les adresses réseau utiles au diagnostic peuvent apparaître dans les événements de découverte et doivent être retirées avant un partage public des logs si nécessaire.

Les logs restent sur le PC concerné. Une analyse complète d’une session nécessite donc de copier les logs de l’émetteur et du récepteur.

## Rétention

Les fichiers sont stockés dans le dossier de données local de l’utilisateur et nettoyés au démarrage puis périodiquement. L’export ne contient que les événements des dernières 24 heures.
