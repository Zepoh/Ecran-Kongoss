# ADR-0019 — Version visible des livrables

- **Statut :** Adoptée
- **Date :** 2026-12-03
- **Périmètre :** application desktop et installateurs Windows

## Décision

La version applicative est la version déclarée dans `package.json`. Elle doit être reportée dans la version racine de `package-lock.json`, exposée par l’endpoint local `/api/info` et affichée dans l’interface. `electron-builder` utilise cette même valeur pour nommer l’installateur, par exemple `Écran-Kongoss Setup 0.2.0.exe`.

La version `0.2.0` identifie le jalon qui regroupe l’interface modernisée et le diagnostic réseau réel. Toute modification importante future devra produire une nouvelle version identifiable : un correctif ciblé augmentera le patch, une évolution fonctionnelle importante augmentera le mineur.

## Conséquences

- L’utilisateur peut distinguer immédiatement les installateurs téléchargés.
- Le numéro visible dans l’application permet de vérifier qu’un ancien exécutable n’est pas utilisé.
- Une construction d’installateur doit être précédée des tests et reliée à un commit de release.
- Les anciens installateurs restent conservés pour comparaison, mais seul le fichier correspondant à la version annoncée doit être installé pour un test courant.
