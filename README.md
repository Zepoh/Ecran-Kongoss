# Écran-Kongoss — preuve de concept LAN First

Premier incrément fonctionnel et volontairement réduit :

- découverte de participants par broadcast UDP sur le réseau local ;
- partage volontaire de l’écran ou d’une fenêtre, sans audio ;
- consultation d’un flux depuis un autre navigateur ;
- signalisation locale sans serveur Internet ;
- interface minimale pour vérifier le parcours fonctionnel.

Le prototype ne couvre pas encore l’AD Mode, le Relay Mode, le multibureau Windows, la mesure de débit, le Network Advisor, l’authentification ou l’UX/UI finale.

## Pré-requis

- Node.js 20 ou plus récent ;
- deux PC sur le même LAN, ou deux instances locales pour inspecter l’interface ;
- un navigateur compatible avec `getDisplayMedia` et WebRTC.

## Lancer une instance

```text
npm start
```

L’interface est disponible localement sur `http://localhost:47890`. Sur chaque PC, ouvrir l’interface depuis `localhost` ; l’agent local se charge de communiquer avec les autres PC du LAN.

Le nom saisi dans `Nom visible` est enregistré localement par l’agent dans `work/profile.json` et reste disponible après un rechargement de la page ou un redémarrage du serveur. La variable `EK_PEER_NAME` peut le remplacer temporairement pour un test.

Pour inspecter deux interfaces sur une même machine :

```text
$env:EK_PORT = "47890"; $env:EK_PEER_NAME = "PC-A"; npm start
$env:EK_PORT = "47892"; $env:EK_PEER_NAME = "PC-B"; npm start
```

La découverte LAN représentative doit être vérifiée sur deux PC distincts. Deux instances Windows partageant le même port UDP de découverte ne reproduisent pas toujours le comportement de deux machines physiques.

Sur deux PC différents, lancer une instance par PC. Le port TCP `47890` et le port UDP `47891` doivent être autorisés sur le réseau privé. Si le nom ou l’adresse annoncée ne sont pas corrects, définir `EK_PEER_NAME` et `EK_HOST`.

## Parcours de test minimal

1. Ouvrir l’interface sur les deux PC.
2. Vérifier que chaque PC apparaît dans la liste des participants de l’autre.
3. Depuis le PC émetteur, cliquer sur `Partager mon écran` en face du participant cible.
4. Choisir un écran ou une fenêtre dans la boîte de dialogue du navigateur.
5. Depuis le PC spectateur, accepter la demande.
6. Vérifier que l’image apparaît, sans audio, puis arrêter la session.

Les critères et les limites sont détaillés dans `docs/test-plan.md`.
