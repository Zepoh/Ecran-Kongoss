# Décision 0006 — Test de connectivité LAN au niveau agent

## Statut

Validée pour le PoC Windows–Windows.

## Décision

Le bouton de test de connectivité vérifie depuis l’agent local l’accès HTTP au service `/api/info` du participant découvert, sur son port TCP annoncé (`47890` dans le parcours standard). Le résultat affiche la latence et confirme l’identité du participant distant.

## Motivation

Un ping ICMP peut réussir alors que le port utilisé par Écran-Kongoss est bloqué, ou qu’un mauvais participant répond. Le test applicatif vérifie le même canal TCP que celui utilisé par la découverte et la signalisation.

## Limite

Ce test ne garantit pas encore la réussite du transport média WebRTC, qui utilise ensuite des candidats et des ports UDP dynamiques. Les états ICE et les mesures du flux restent nécessaires pour valider la vidéo.
