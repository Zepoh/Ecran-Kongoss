# Matrice de compatibilité Écran-Kongoss

Cette matrice décrit la compatibilité du protocole, pas seulement celle du numéro de version de l’application. Elle doit être mise à jour avec chaque version qui modifie la découverte, la signalisation ou les capacités réseau.

| Pair observé | Protocole annoncé | Capacités | État attendu | Partage vidéo |
|---|---:|---|---|---|
| 0.7.0 ↔ 0.7.0 | v1 ↔ v1 | Toutes les capacités v1 | Compatible | Oui, parcours simplifié et reprise unique |
| 0.7.0 ↔ 0.6.0 | v1 ↔ v1 | Toutes les capacités v1 | Compatible avec limites | Oui, mais l’ancienne interface peut demander une confirmation supplémentaire et ne connaît pas la reprise 0.7.0 |
| 0.7.0 ↔ 0.5.9 | v1 ↔ absent | Capacités historiques supposées | Mise à jour recommandée | Possible sous réserve du parcours ancien, sans garantie de reprise |
| 0.6.0 ↔ version ancienne sans métadonnées | v1 ↔ absent | Capacités historiques supposées | Mise à jour recommandée | Oui, mode rétrocompatible v1 |
| v1 complet ↔ v1 sans capacités optionnelles | v1 ↔ v1 | Capacités obligatoires communes | Compatible avec limites | Oui, avec les fonctions communes |
| v1 ↔ v2 uniquement | v1 ↔ v2 | Aucune version commune sûre | Incompatible | Non |
| Métadonnées invalides ou capacité obligatoire absente | invalide | Incomplètes | Incompatible | Non |

## Protocole v1 actuel

Capacités obligatoires : `discovery`, `signal-http`, `webrtc-video`.

Capacités optionnelles : `ice-candidates`, `casting-sessions`, `multi-viewers`.

La version applicative actuelle est exposée séparément dans `appVersion`. Les champs `protocolVersion`, `minProtocolVersion`, `maxProtocolVersion` et `capabilities` sont annoncés par UDP et ajoutés aux messages de signalisation signés par l’agent. La version 0.7.0 conserve le protocole v1 ; ses améliorations de parcours et de reprise sont donc négociées comme des capacités de l’application, pas comme une nouvelle version de protocole.

## Règles de support

- Un pair ancien sans métadonnées est accepté comme pair v1 historique et reçoit l’état « Mise à jour recommandée ».
- Un pair avec une version commune mais des capacités optionnelles absentes reste utilisable en mode limité.
- Un pair sans version commune sûre ou sans capacité obligatoire est refusé avant la signalisation de session.
- Une version applicative supérieure n’est pas automatiquement incompatible ; la négociation du protocole fait foi.
- « Compatible » décrit le protocole et les capacités obligatoires ; il ne promet pas que l’ancienne interface possède les mêmes actions ou la reprise automatique.
- Une validation sur deux PC physiques est distincte de la matrice simulée : chaque combinaison doit être essayée et datée avant d’être annoncée comme validée.
- Toute évolution incompatible doit créer une nouvelle ligne, un nouvel ADR, des tests simulés et une validation réelle sur les combinaisons concernées.
