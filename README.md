# Écran-Kongoss — preuve de concept LAN First

Premier incrément fonctionnel et volontairement réduit :

- découverte de participants par broadcast UDP sur le réseau local ;
- partage volontaire de l’écran ou d’une fenêtre, sans audio ;
- consultation d’un flux depuis un autre navigateur ;
- signalisation locale sans serveur Internet ;
- interface minimale pour vérifier le parcours fonctionnel.

L’icône Windows privilégie maintenant une silhouette de moniteur et un « K » contrasté, conçus pour rester reconnaissables sur la barre des tâches et dans les listes d’applications aux tailles de 16 à 32 px. Le fichier SVG est conservé comme source vectorielle ; le PNG haute résolution sert à l’empaquetage Windows.

Le prototype ne couvre pas encore l’AD Mode, le Relay Mode, le multibureau Windows, la mesure de débit, le Network Advisor, l’authentification ou l’UX/UI finale.

## En bref

Écran-Kongoss permet à des collègues présents sur le même réseau local de partager volontairement un écran ou une fenêtre et de regarder le flux vidéo sans serveur Internet ni audio.

- **Pour qui ?** Équipes travaillant sur un même LAN et ayant besoin d’un partage vidéo direct entre PC.
- **Comment l’utiliser ?** Télécharger l’installeur Windows depuis la page [GitHub Releases](https://github.com/Zepoh/Ecran-Kongoss/releases), l’installer sur les deux PC, puis autoriser explicitement le pair découvert.
- **État réel :** le partage Windows–Windows a déjà fonctionné sur les réseaux essayés ; la compatibilité inter-versions v1 est testée par agents simulés, mais doit encore être confirmée sur deux installations physiques.
- **Si aucune release n’est disponible :** le projet reste en phase de préparation de distribution ; la compilation n’est pas nécessaire pour les utilisateurs dès qu’un installeur de release est publié.

Le parcours d’installation est détaillé dans [docs/install-windows.md](docs/install-windows.md) et le script de démonstration réelle dans [docs/demo-video-script.md](docs/demo-video-script.md).

## Pré-requis

- Node.js 20 ou plus récent ;
- deux PC sur le même LAN, ou deux instances locales pour inspecter l’interface ;
- un navigateur compatible avec `getDisplayMedia` et WebRTC.

## Lancer une instance

```text
npm start
```

L’interface est disponible localement sur `http://localhost:47890`. Sur chaque PC, ouvrir l’interface depuis `localhost` ; l’agent local se charge de communiquer avec les autres PC du LAN.

Le nom saisi dans `Nom visible` est enregistré localement par l’agent dans le profil utilisateur : `%APPDATA%\Ecran-Kongoss\profile.json` sous Windows et `~/.config/Ecran-Kongoss/profile.json` sous Linux. Il reste donc disponible après un rechargement, un redémarrage et une mise à jour du dépôt. Une ancienne configuration située dans `work/profile.json` est migrée automatiquement.

Une fois le nom enregistré dans l’interface, il est prioritaire sur `EK_PEER_NAME`. Cette variable sert uniquement à initialiser un profil de test sans configuration existante. Pour forcer temporairement un nom de test, définir aussi `EK_FORCE_PEER_NAME=true`.

Pour inspecter deux interfaces sur une même machine :

```text
$env:EK_PORT = "47890"; $env:EK_PROFILE_PATH = "$pwd\work\profile-a.json"; $env:EK_PEER_NAME = "PC-A"; npm start
$env:EK_PORT = "47892"; $env:EK_PROFILE_PATH = "$pwd\work\profile-b.json"; $env:EK_PEER_NAME = "PC-B"; npm start
```

La découverte LAN représentative doit être vérifiée sur deux PC distincts. Deux instances Windows partageant le même port UDP de découverte ne reproduisent pas toujours le comportement de deux machines physiques.

Sur deux PC différents, lancer une instance par PC. L’agent sélectionne automatiquement une interface Wi-Fi ou Ethernet active et ignore les adaptateurs VPN et virtuels courants. `EK_HOST` reste disponible uniquement comme override de développement si l’adresse annoncée doit être forcée pendant un test.

Cette sélection est réévaluée pendant l’exécution. Après un changement de Wi-Fi ou d’Ethernet, l’agent réannonce automatiquement la nouvelle adresse ; il n’est donc pas nécessaire de redémarrer l’agent en rechargeant la page. Un rechargement de page recharge seulement l’interface et ne doit pas interrompre une session active.

Si le port TCP `47890` ou UDP `47891` est déjà utilisé, l’agent s’arrête avec un message explicite indiquant le port concerné. Cette situation doit être corrigée en fermant l’autre processus ou en définissant `EK_PORT` et `EK_DISCOVERY_PORT` ensemble pour un test de développement.

Les API d’interface, de profil, de logs et de diagnostic sont locales à la machine. La signalisation entre agents est signée par une identité d’installation persistante. La découverte UDP sert à trouver un candidat ; elle ne vaut pas encore jumelage de confiance.

## Utiliser Écran-Kongoss

1. Démarrer l’agent sur les deux PC et ouvrir `http://localhost:47890` dans un navigateur.
2. Donner à chaque PC un nom distinct dans `Nom visible`, puis cliquer sur `Enregistrer`.
3. Attendre que les deux PC apparaissent dans `Participants découverts sur le LAN`.
4. Sur le PC caster, cliquer sur `Démarrer une diffusion` et choisir un écran ou une fenêtre. La diffusion peut rester disponible sans spectateur.
5. Sur le PC streamer, attendre que le participant affiche `Diffusion disponible`, puis cliquer sur `Demander le flux de …`.
6. Sur le caster, accepter ou refuser la demande dans `Demandes de consultation`.
7. Vérifier l’image et les indicateurs de qualité côté streamer. Le caster voit le nombre, la liste et le schéma de ses spectateurs.
8. Le caster peut cliquer sur `Révoquer` pour arrêter une session précise, ou `Arrêter ma diffusion` pour fermer la diffusion entière.

L’arrêt peut aussi être effectué depuis la barre native du navigateur (`Arrêter le partage`). Dans ce cas, la piste vidéo est détectée comme terminée et la session est retirée automatiquement des deux interfaces.

Le récepteur affiche le RTT, le débit entrant, les pertes de paquets, la résolution et les images perdues lorsque le navigateur fournit ces mesures. Ces informations servent au diagnostic ; elles ne constituent pas encore un benchmark réseau.

## Enveloppe desktop expérimentale

Le dépôt contient une enveloppe Electron qui démarre l’agent et ouvre automatiquement l’interface locale :

```text
npm install
npm run desktop
```

En développement, il ne faut pas réinstaller l’application après chaque modification. Recharge l’interface pour une modification de l’UI ; redémarre `npm run desktop` pour une modification du serveur ou de l’enveloppe Electron. La reconstruction et la réinstallation de l’installateur ne sont nécessaires que pour tester le paquet Windows, le pare-feu, la désinstallation ou une modification des dépendances.

Pour produire un installateur Windows de test :

```text
npm run package:windows
```

L’installateur généré n’est pas encore une alpha distribuable : la signature, la mesure mémoire et l’audit complet de la chaîne de build restent à finaliser.

L’installateur de la branche d’intégration contient désormais les règles pare-feu minimales du protocole : TCP `47890` pour l’agent et UDP `47891` pour la découverte, limitées au profil réseau privé et supprimées à la désinstallation. Cette intégration doit encore être vérifiée sur Windows après installation.

Dans l’application Electron, le bouton de partage ouvre un sélecteur natif de fenêtre ou d’écran. La capture est autorisée uniquement depuis l’interface locale et uniquement après une action utilisateur.

Avant un partage entre deux installations, chaque PC doit aussi afficher l’autre dans « Participants découverts sur le LAN » puis l’autoriser. L’autorisation est mémorisée avec la clé publique du pair ; elle peut être révoquée et un changement de clé invalide l’autorisation.

Les messages de session portent un horodatage vérifié et expirent après 30 secondes afin de limiter la réutilisation d’une ancienne signalisation.

## Logs de diagnostic

Chaque PC conserve localement les activités de son navigateur et de son agent, qu’il soit émetteur ou récepteur. Les événements de partage, de découverte, de signalisation, d’ICE/WebRTC, de lecture vidéo et de qualité de connexion sont enregistrés au format JSONL. Depuis la version 0.5.5, les journaux de session incluent aussi l’interface et l’adresse locales, le SSID, le profil réseau Windows, les candidats ICE, la paire de transport choisie et les compteurs d’images émises/reçues/décodées. Cela aide à séparer une panne de capture, de transport UDP ou de lecture locale ; ces traces ne prouvent pas à elles seules qu’un pare-feu ou un point d’accès bloque le trafic.

Les sept contrôles réseau sont recalculés après les actions qui changent leurs preuves : actualisation et changement d’interface, découverte ou autorisation d’un pair, test TCP, demande/acceptation d’un flux, transition ICE/WebRTC, première image, échec ou arrêt du partage. Le contrôle TCP s’appuie sur le test ciblé ou une signalisation livrée par TCP ; le contrôle WebRTC reste en attente jusqu’à la première image décodée et repasse en attente après l’arrêt normal d’une session.

Le bouton `Copier les logs des dernières 24 h` copie les logs de l’instance locale. S’il n’y a aucun événement, il copie un message explicite indiquant que les logs sont vides. Si le navigateur bloque le presse-papier, le bouton `Télécharger les logs` fournit le même contenu dans un fichier `.jsonl`. Pour analyser une session, copier les logs des deux PC et les comparer avec leur identifiant de session. Aucun contenu vidéo n’est enregistré.

Les logs sont conservés pendant 24 heures puis nettoyés automatiquement, au démarrage de l’agent et pendant son fonctionnement. Sous Windows, ils sont stockés dans `%LOCALAPPDATA%\Ecran-Kongoss\logs` ; ils ne font pas partie du dépôt Git.

Si le bouton affiche `Not found` après une mise à jour, l’ancien agent Node.js est encore actif en mémoire. Arrêter la fenêtre PowerShell avec `Ctrl+C`, exécuter `git pull`, puis relancer `npm start`.

Dans une session d’émission, l’interface affiche la source sélectionnée — écran, fenêtre ou onglet — lorsque le navigateur fournit son libellé. Certains navigateurs masquent le nom exact de la fenêtre pour des raisons de sécurité.

## Parcours de test minimal

1. Ouvrir l’interface sur les deux PC.
2. Vérifier que chaque PC apparaît dans la liste des participants de l’autre.
3. Sur le PC caster, cliquer sur `Démarrer une diffusion` et choisir un écran ou une fenêtre.
4. Sur le PC spectateur, cliquer sur `Demander le flux de …` lorsque la diffusion est annoncée.
5. Sur le caster, accepter la demande.
6. Vérifier que l’image apparaît, sans audio, puis révoquer la session ou arrêter la diffusion.

Les critères et les limites sont détaillés dans `docs/test-plan.md`.

## Après le PoC

Le PoC est validé comme preuve fonctionnelle Windows–Windows, mais pas encore comme version distribuable sans assistance. Le [plan de sécurité](docs/security-plan.md), la [feuille de route](docs/roadmap.md) et la [décision de distribution](docs/decisions/0007-security-and-distribution.md) décrivent les étapes suivantes. Electron est une orientation d’expérimentation pour le paquet Windows ; le protocole LAN/WebRTC doit rester interopérable avec Linux.

### Compatibilité entre versions

Le numéro de version visible aide au diagnostic, mais la compatibilité future sera déterminée par une négociation de version de protocole et de capacités. Une version ancienne pourra fonctionner avec une version récente uniquement si elles partagent une version de protocole sûre. Les mises à jour depuis le LAN sont prévues après cette négociation et devront être signées, vérifiées, confirmées par l’utilisateur et protégées contre le downgrade ; un PC découvert ne sera jamais autorisé à distribuer ou exécuter automatiquement un installateur.

La version 0.6.0 annonce déjà la version de protocole et les capacités d’un pair, puis affiche son état de compatibilité. Consultez la [matrice de compatibilité](docs/compatibility-matrix.md) et la [checklist de release](docs/release-checklist.md) pour connaître les limites avant installation.

## Distribution et licence

Les versions distribuées doivent être publiées dans une GitHub Release avec leur installeur Windows, leur hash SHA-256, leurs versions testées, leur procédure de désinstallation et leurs limites connues. La licence proposée pour préserver les avis d’auteur et faciliter la redistribution est [Apache License 2.0](docs/licensing.md) ; elle n’est pas encore déclarée comme licence juridique du dépôt tant que les titulaires des droits ne l’ont pas confirmée.

Les notes préparées pour la prochaine release sont dans [docs/releases/0.6.0.md](docs/releases/0.6.0.md). Elles distinguent les scénarios simulés des validations physiques encore manquantes.
