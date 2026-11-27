# Versionning et branching

## Dépôt de référence

Le dépôt de développement se trouve dans `D:\Projets\ecran-kongoss-developpement`.

Le dépôt doit rester léger : ne pas versionner `node_modules/`, les journaux, les captures temporaires, les secrets ou les artefacts générés. Les livrables utiles sont conservés dans `outputs/` uniquement lorsqu’ils sont explicitement destinés à être remis.

## Branches

- `main` : état intégrable et vérifié ;
- `feature/<sujet>` : évolution fonctionnelle ;
- `fix/<sujet>` : correction ;
- `docs/<sujet>` : documentation et décisions ;
- `test/<sujet>` : expérimentation reproductible.

Les branches doivent être courtes et ciblées. Une décision de protocole qui modifie le comportement du prototype doit être développée dans une branche dédiée, documentée dans `docs/decisions/`, puis fusionnée avec les tests et la mise à jour de `docs/architecture.md`.

## Commits

Utiliser un préfixe explicite :

- `feat:` fonctionnalité ;
- `fix:` correction ;
- `docs:` documentation ;
- `test:` test ou expérimentation ;
- `refactor:` restructuration sans changement fonctionnel ;
- `chore:` maintenance.

Un commit doit rester compréhensible et vérifiable. Pour une décision technique, le message doit renvoyer à l’ADR concerné, par exemple `test: experiment direct WebRTC on LAN (ADR-0001)`.

## Règle de validation

Avant fusion vers `main` :

1. exécuter `npm run check` ;
2. exécuter `npm run smoke` lorsque le changement touche le serveur, la découverte ou la signalisation ;
3. mettre à jour le plan de test si un comportement ou un risque change ;
4. marquer séparément ce qui est validé, proposé ou encore à expérimenter.

## Décisions de protocole

Toute décision concernant la découverte, la signalisation, le transport média, les codecs, le relais, la sécurité réseau ou le basculement Internet doit avoir un document dans `docs/decisions/`. Une technologie étudiée n’est pas une technologie validée.
