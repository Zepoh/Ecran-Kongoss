# Décision 0004 — Apprentissage du participant pendant la signalisation

## Statut

Validée pour le PoC Windows–Windows.

## Décision

Lorsqu’une instance reçoit un message de signalisation interne, elle mémorise temporairement l’identifiant, le nom, l’adresse et le port HTTP annoncés par l’émetteur. Cette information permet de renvoyer une réponse WebRTC même si une annonce UDP de découverte a expiré entre-temps.

## Motivation

Une session pouvait être découverte et recevoir une offre, puis échouer au moment où le récepteur envoyait sa réponse avec `Peer not discovered`. La découverte UDP et la signalisation doivent donc pouvoir se renforcer mutuellement.

## Limites

Cette mémorisation reste temporaire et dépend de la validité de l’adresse annoncée. Le réseau local est considéré comme un environnement de confiance pour le PoC ; une authentification des messages sera étudiée séparément.
