# Test manuel — casting Windows–Windows

## Statut

À exécuter sur deux PC Windows physiques avec la même version d’Écran-Kongoss. Ce document ne présente aucun résultat comme validé avant l’exécution réelle.

## Préparation

1. Connecter les deux PC au même réseau local, sans dépendre d’Internet.
2. Installer le même installateur sur les deux PC ou construire la branche `feat/casting-session-management` avec `npm run package:windows`.
3. Ouvrir Écran-Kongoss sur les deux PC et donner à chacun un nom visible distinct.
4. Vérifier que chaque PC apparaît dans `Participants découverts sur le LAN`.
5. Autoriser le pair sur les deux PC et vérifier l’empreinte affichée.

## Scénario principal

### PC A — caster

1. Cliquer sur `Démarrer une diffusion`.
2. Choisir une fenêtre ou un écran.
3. Vérifier immédiatement `Rôle actuel : ÉMETTEUR · CAST`.
4. Vérifier que la diffusion reste active avec `Aucun spectateur connecté`.

### PC B — streamer

1. Attendre que PC A affiche `Diffusion disponible`.
2. Cliquer sur `Demander le flux de …`.

### Retour sur PC A

1. Vérifier que la demande apparaît dans `Demandes de consultation`.
2. Cliquer sur `Accepter`.
3. Vérifier le compteur, la liste et le schéma caster → spectateur.

### Révocation et arrêt

1. Depuis PC A, cliquer sur `Révoquer` pour le spectateur B.
2. Vérifier que le flux disparaît sur PC B sans arrêter la diffusion locale.
3. Depuis PC A, cliquer sur `Arrêter ma diffusion`.
4. Vérifier que le rôle redevient `AUCUN PARTAGE` et que PC B ne voit plus `Diffusion disponible`.

## Résultats à consigner

| Date | PC A / version | PC B / version | Découverte | Demande | Acceptation | Première image | Révocation | Arrêt global | Résultat |
|---|---|---|---|---|---|---|---|---|---|
| À remplir | À remplir | À remplir | À remplir | À remplir | À remplir | À remplir | À remplir | À remplir | À remplir |

En cas d’échec, copier les logs des deux PC immédiatement. Comparer au minimum les événements `cast-started`, `stream-requested`, `stream-request-received`, `stream-request-accepted`, `connection-state-changed`, `first-frame-rendered`, `viewer-session-stopped` et `cast-stopped`.

## Test multi-spectateurs

Le scénario avec deux spectateurs simultanés nécessite un troisième PC ou une seconde identité de test. Il faut accepter deux demandes, vérifier deux entrées dans la liste et révoquer un seul spectateur en vérifiant que l’autre session continue.

## Preuves déjà disponibles

- `npm test` passe localement ;
- `npm run casting-test` vérifie un caster et deux demandeurs au niveau découverte/signalisation ;
- ces tests automatisés ne valident pas la capture ni le rendu WebRTC sur deux PC physiques.
