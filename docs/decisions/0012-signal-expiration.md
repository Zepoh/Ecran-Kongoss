# Décision 0012 — Expiration de la signalisation

## Statut

Implémentée dans le socle ; validation sur deux PC réels encore requise.

## Décision

Chaque message de signalisation reçoit une date d’émission autoritative côté agent. Un message dont l’horodatage dépasse 30 secondes, dans le passé ou dans le futur, est rejeté et n’est pas remis à l’interface. Les messages déjà en file d’attente sont contrôlés à leur lecture.

## Conséquences

Une ancienne offre, réponse, candidate ICE ou notification d’arrêt ne peut pas être rejouée indéfiniment après une interruption. Cette durée limite aussi les effets d’un décalage d’horloge important ; le test sur deux PC et la gestion d’un éventuel renouvellement de session restent à confirmer.
