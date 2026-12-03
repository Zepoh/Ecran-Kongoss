# ADR-0017 — Gestion du casting sans spectateur et des spectateurs multiples

## Statut

Implémenté dans la branche `feat/casting-session-management`. Les tests locaux de l’agent et de l’interface passent ; le parcours complet entre deux installations Windows réelles reste à exécuter.

## Contexte

Le premier flux permettait à l’émetteur de choisir directement un pair avant de capturer son écran. Ce modèle ne couvre pas le user flow retenu : un caster doit pouvoir préparer une diffusion sans spectateur, puis traiter des demandes de consultation au fur et à mesure.

## Décision

- L’agent publie `casting` et une description courte de la source dans ses annonces UDP et dans `/api/peers`.
- L’interface locale active ou désactive cet état avec `POST /api/cast-state`. L’état est une présence réseau, pas une autorisation.
- Un streamer autorisé envoie un signal `stream-request` au caster lorsqu’il demande une diffusion.
- Le caster affiche chaque demande et peut l’accepter ou la refuser.
- Après acceptation, le caster crée une connexion WebRTC et une session séparées pour ce spectateur, en réutilisant les pistes vidéo de la capture active.
- Une révocation ou un arrêt envoie `share-stopped` au spectateur concerné et ferme uniquement sa connexion. `Arrêter ma diffusion` ferme toutes les sessions et retire l’annonce `casting`.
- Le caster affiche le nombre, la liste et un schéma simple des spectateurs actifs.

## Sécurité et limites

La découverte d’une diffusion ne donne aucun accès au média. La signalisation reste relayée uniquement pour un pair autorisé, et le consentement du caster est requis pour chaque session. Le média reste direct en WebRTC, sans relais Internet et sans audio dans ce périmètre. L’état d’annonce peut être observé sur le LAN ; il ne contient ni capture ni secret.

## Vérification

- `npm run check` vérifie la syntaxe serveur et navigateur.
- `npm run smoke` vérifie l’annonce d’un pair en casting et l’activation/désactivation de l’état local.
- `npm run casting-test` vérifie avec trois agents locaux la découverte, l’autorisation et deux demandes indépendantes de consultation.
- `npm run ui-test` vérifie la présence des commandes de casting, des demandes et de la topologie.
- Le test Windows–Windows avec deux installations doit encore confirmer la demande, l’acceptation, deux spectateurs simultanés, la révocation d’un seul spectateur et l’arrêt global.
