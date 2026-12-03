# Versionning et branching

## Dépôt de référence

Le dépôt de développement se trouve dans `D:\Projets\ecran-kongoss-developpement`.

Le dépôt doit rester léger : ne pas versionner `node_modules/`, les journaux, les captures temporaires, les secrets ou les artefacts générés. Les livrables utiles sont conservés dans `outputs/` uniquement lorsqu’ils sont explicitement destinés à être remis.

## Version applicative et installateurs

Écran-Kongoss utilise une version de type SemVer pendant le PoC :

- `0.2.1` : correction ciblée sans nouveau parcours utilisateur ;
- `0.3.0` : évolution fonctionnelle importante, par exemple une étape du multibureau Windows ;
- `1.0.0` : première version considérée comme stable pour la diffusion.

Une modification importante doit augmenter au minimum le numéro mineur. La version de référence est celle de `package.json`; la version racine de `package-lock.json` doit rester alignée. Elle est aussi exposée par `/api/info` et affichée dans le pied de page de l’application.

Chaque installateur Windows est généré après les tests et porte cette version dans son nom, par exemple `Écran-Kongoss Setup 0.2.0.exe`. Il ne faut pas renommer manuellement un ancien fichier : il faut modifier la version, reconstruire l’installateur et conserver le commit correspondant.

## Branches

- `main` : état intégrable et vérifié ;
- `feature/<sujet>` : évolution fonctionnelle ;
- `fix/<sujet>` : correction ;
- `docs/<sujet>` : documentation et décisions ;
- `test/<sujet>` : expérimentation reproductible.

Les branches doivent être courtes et ciblées. Une décision de protocole qui modifie le comportement du prototype doit être développée dans une branche dédiée, documentée dans `docs/decisions/`, puis fusionnée avec les tests et la mise à jour de `docs/architecture.md`.

## Cycle obligatoire d’une fonctionnalité

1. Partir de la branche d’intégration à jour.
2. Créer une branche dédiée `feature/<sujet>` ou `fix/<sujet>`.
3. Faire des commits courts, chacun correspondant à une étape vérifiable.
4. Exécuter les contrôles et documenter la décision ou le comportement concerné.
5. Fusionner la branche avec `--no-ff` dans la branche d’intégration uniquement lorsque la fonctionnalité est terminée.
6. Pousser la branche d’intégration et supprimer la branche de travail locale après la fusion.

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
