# Décision 0014 — Réévaluation réseau et diagnostic des ports

## Statut

Implémentée dans l’agent ; validation sur plusieurs topologies réseau encore requise.

## Décision

L’agent réévalue périodiquement les interfaces IPv4 Wi-Fi et Ethernet candidates pendant son fonctionnement. Lorsqu’une adresse ou une interface prioritaire change, il met à jour l’identité réseau annoncée et relance la découverte LAN avec la nouvelle adresse. Un rechargement de l’interface web ne redémarre pas l’agent.

Si le port TCP de l’agent ou le port UDP de découverte est déjà utilisé, le démarrage échoue avec un message indiquant le protocole et le port concernés. L’application ne choisit pas silencieusement un autre port, afin de ne pas créer une incompatibilité de découverte entre participants.

## Motif

Le réseau peut changer pendant que l’application reste ouverte, et plusieurs interfaces peuvent être présentes sur une même machine. Redémarrer l’agent à chaque rechargement interromprait les sessions et pourrait aggraver les conflits de port. Un diagnostic explicite permet de corriger la cause sans masquer l’état du protocole.

## Impact

Le parcours normal ne nécessite plus de redémarrage après un changement Wi-Fi ou Ethernet. Les ports par défaut restent TCP `47890` et UDP `47891`. Les overrides `EK_PORT` et `EK_DISCOVERY_PORT` restent réservés aux tests de développement et doivent être définis ensemble lorsqu’ils sont modifiés.
