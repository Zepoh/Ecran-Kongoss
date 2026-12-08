# Checklist de release Écran-Kongoss

Cette checklist s’applique à chaque version importante distribuée hors du dépôt de développement.

## Avant publication

- [ ] Version SemVer alignée dans `package.json`, `package-lock.json`, `/api/info` et l’interface.
- [ ] README compréhensible sans compiler le projet pour découvrir le produit.
- [ ] Changements importants et limites documentés.
- [ ] Matrice de compatibilité mise à jour.
- [ ] Tests automatisés exécutés et limites connues consignées.
- [ ] `npm run local-loop-test` passe avec deux agents isolés et les scénarios d’échec.
- [ ] `npm run external-validation-gate` passe avec un manifeste d’évidence réel et anonymisé.
- [ ] Test réel Windows–Windows associé à la version, ou absence explicitement déclarée.
- [ ] Vidéo réelle conservée avec les PC, versions, réseau et scénario exacts, ou absence explicitement déclarée.
- [ ] Installation, lancement, partage, désinstallation et reprise après échec vérifiés sur Windows.
- [ ] Cinq retours externes indépendants recueillis avant toute annonce plus large.
- [ ] Installeur Windows généré à partir du commit publié.
- [ ] SHA-256 calculé et conservé dans les notes de release.

## Notes GitHub Release

Chaque release doit contenir :

- l’installeur Windows joint à la release ;
- le hash SHA-256 de chaque artefact ;
- les changements importants en langage utilisateur ;
- les versions et scénarios réellement testés ;
- la procédure de désinstallation Windows ;
- les limites et validations encore manquantes ;
- un lien vers le README et le guide de diagnostic.

## Sécurité de distribution

- [ ] L’installeur est signé avant une annonce large.
- [ ] Les dépendances et licences tierces sont inventoriées.
- [ ] Aucun secret, journal utilisateur ou dossier `test utilisateur/` n’est inclus.
- [ ] Une mise à jour ou un installeur téléchargé depuis le LAN n’est jamais exécuté sans signature vérifiée et confirmation utilisateur.
