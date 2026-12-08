# ADR-0001 — Protocole du premier PoC LAN

- Statut : PROPOSÉ / À EXPÉRIMENTER
- Date : 2026-11-27
- Portée : preuve de concept initiale

## Contexte

Écran-Kongoss doit découvrir des participants sur un réseau local, permettre un partage volontaire d’écran ou de fenêtre et fonctionner sans dépendre d’Internet. La première preuve doit rester petite et interopérable entre Windows et Linux.

## Proposition actuelle

Le PoC utilise :

1. un agent Node.js local par PC ;
2. une annonce UDP périodique pour la découverte des participants, envoyée sur le broadcast général et sur le broadcast dirigé de l’interface réseau annoncée ;
3. des messages de signalisation WebRTC échangés par HTTP entre agents locaux ;
4. un flux vidéo WebRTC direct entre les navigateurs ;
5. aucune piste audio et aucun relais média dans le premier incrément.

Cette proposition est compatible avec le principe « LAN First, Internet When Necessary », mais elle n’est pas encore une décision définitive de protocole.

## Alternatives à comparer

- mDNS/DNS-SD pour la découverte ;
- serveur de signalisation local unique ;
- SFU local pour plusieurs spectateurs ;
- relais média ou transport différent si les mesures l’exigent.

## Conséquences attendues

- peu de dépendances et installation simple ;
- charge média principalement portée par les navigateurs et les PC émetteurs ;
- dépendance aux pare-feu, au profil réseau et aux politiques du navigateur ;
- absence de relais dans le PoC, donc capacité limitée à un petit groupe ;
- capture à tester séparément sur Windows et Linux.

## Conditions de validation

La proposition ne pourra être validée qu’après :

- découverte réelle entre un PC Windows et un PC Linux ;
- partage dans les deux sens ;
- consultation sans Internet ;
- mesure de délai, stabilité, CPU et débit ;
- vérification des permissions et du comportement des pare-feu.

## Règle de mise à jour

Toute évolution de protocole doit créer un nouvel ADR ou réviser celui-ci avec son statut, ses mesures et ses conséquences. Les résultats illustratifs ne doivent pas être présentés comme des mesures réelles.

## Test de découverte du 27 novembre 2026

Dans la topologie de partage de connexion utilisée pour le PoC, l’envoi UDP direct vers `172.21.253.76:47891` fonctionne, tandis que le broadcast général `255.255.255.255` ne permettait pas la découverte. Le broadcast dirigé `172.21.253.127:47891` a été reçu par le PC B. Le prototype envoie désormais les deux formes d’annonce. La validation complète reste à confirmer après redémarrage des deux agents avec cette version.
