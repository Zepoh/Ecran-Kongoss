# Décision 0005 — Identité de signalisation authoritative côté agent

## Statut

Validée pour le PoC Windows–Windows.

## Décision

Lorsqu’un agent relaie un message de signalisation, il remplace l’identité réseau fournie par le navigateur par sa propre identité active : identifiant, nom, adresse annoncée et port HTTP.

## Motivation

Une page ouverte avant un changement de réseau peut conserver une ancienne identité dans sa mémoire. Cela provoquait l’envoi d’une adresse devenue invalide, même lorsque les deux ports TCP actuels étaient accessibles.

## Conséquence

Le navigateur doit toujours être rechargé après le redémarrage de l’agent, mais une ancienne page ne peut plus imposer une ancienne adresse réseau aux messages relayés par l’agent.
