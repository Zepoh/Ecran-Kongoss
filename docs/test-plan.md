# Plan de test — PoC 0.1

## Compatibilité inter-versions — prochaine tranche

La version 0.6.0 ajoute des scénarios avec deux agents simulant des versions différentes :

- annonce de la version applicative, du protocole et des capacités ;
- négociation de la plus haute version commune sûre ;
- compatibilité complète et compatibilité avec capacités limitées ;
- refus explicite lorsqu’il n’existe aucune version commune ;
- champ ou capacité inconnue ignoré sans interrompre la session ;
- tentative de downgrade vers une version sous le minimum de sécurité refusée ;
- affichage cohérent de l’état « compatible », « limité », « mise à jour recommandée » ou « incompatible ».

Les tests de mise à jour LAN viendront ensuite : source explicitement autorisée, signature et hash valides, paquet modifié ou non signé refusé, downgrade refusé, confirmation obligatoire, téléchargement interrompu sans exécution partielle et absence de lancement automatique.

## Ce que le PoC doit démontrer

1. Deux instances sur un même LAN se découvrent sans Internet.
2. La présence d’un PC ne donne pas automatiquement accès à son écran.
3. L’émetteur choisit explicitement l’écran ou la fenêtre à partager.
4. Le spectateur demande le flux avec « Regarder » ; l’émetteur accepte la demande et l’offre correspondante est ensuite acceptée automatiquement côté spectateur.
5. Un flux vidéo sans audio est consultable sur un autre PC.
6. L’émetteur peut arrêter la session.
7. Le nom visible enregistré reste identique après rechargement de la page, redémarrage de l’agent et mise à jour du dépôt.
8. L’émetteur affiche la confirmation que le spectateur reçoit la première image ; le spectateur affiche l’état de lecture du flux.
9. Le spectateur affiche les indicateurs de qualité de la session : RTT, débit entrant, pertes de paquets, résolution et images perdues lorsque le navigateur les fournit.
10. Les deux rôles enregistrent leurs activités dans les logs locaux, copiables depuis l’interface, et les événements de plus de 24 heures sont supprimés.
11. Un récepteur peut renvoyer la réponse WebRTC après avoir reçu une offre, même si la dernière annonce UDP du participant émetteur a expiré.
12. Un message relayé utilise l’identité réseau active de l’agent, même si la page du navigateur conserve une ancienne adresse.
13. L’arrêt natif de la capture dans le navigateur retire la session de l’émetteur et du récepteur.
14. Le test de connectivité d’un participant indique si son agent répond sur le canal TCP de contrôle et affiche la latence.
15. Un double-clic sur un flux reçu active ou quitte le plein écran ; un bouton explicite offre la même action.
16. Sans `EK_HOST`, l’agent sélectionne une interface Wi-Fi ou Ethernet active et n’annonce pas prioritairement une carte VPN ou virtuelle.
17. Une identité d’installation reste stable après redémarrage et un message inter-agent signé avec une signature invalide est rejeté.
18. L’enveloppe Electron démarre l’agent, ouvre l’interface locale, empêche une seconde instance et arrête l’agent à la fermeture.
19. Un paquet Windows NSIS démarre l’agent local sans `npm start` et son audit de production ne signale aucune vulnérabilité.
20. Le script NSIS crée les règles TCP 47890, UDP découverte 47891 et UDP média WebRTC temporaire, toutes limitées à l’application et au profil privé, puis les supprime à la désinstallation.
21. Un pair doit être autorisé localement avant qu’une signalisation de session soit relayée ; l’autorisation persiste et peut être révoquée.
22. Un message de signalisation vieux de plus de 30 secondes est rejeté et ne rejoint pas la file de session.
23. Dans l’application Electron, une action de partage ouvre un choix de fenêtre ou d’écran et produit une piste vidéo sans erreur `Not supported`.
24. Un changement d’adresse Wi-Fi ou Ethernet pendant l’exécution produit une nouvelle annonce LAN sans redémarrage de l’agent.
25. Un port TCP ou UDP occupé produit une erreur explicite et ne laisse pas de socket partiellement ouvert.
26. Le bouton « Plein écran » fonctionne avec l’API native lorsqu’elle est disponible et bascule vers le mode plein écran intégré lorsqu’elle est refusée ou indisponible.
27. Le mode de débogage affiche les interfaces candidates, l’adresse annoncée, les ports, les pairs et la distinction TCP/WebRTC sans exposer le contenu vidéo.
28. Le parcours user flow est testable de l’ouverture à l’arrêt, y compris refus, changement réseau, perte d’Internet avec LAN maintenu et arrêt natif.
29. Le caster peut démarrer une diffusion sans spectateur, annoncer sa disponibilité, accepter ou refuser une demande, afficher le nombre et la liste des spectateurs, révoquer une session précise et arrêter toutes les sessions.
30. Le parcours normal PC B → PC A ne demande qu’un clic « Diffuser », un clic « Regarder » et une autorisation sur PC B ; une offre spontanée ne doit jamais être auto-acceptée.
31. Une absence de première image déclenche au plus une nouvelle tentative liée à la même session approuvée ; un second échec est journalisé et présenté comme diagnostic.

## Tests locaux reproductibles

### Vérifications statiques

- `npm run check` doit terminer sans erreur.
- Le serveur doit démarrer sans téléchargement de dépendance.
- `npm run casting-test` vérifie avec trois agents locaux (un caster et deux demandeurs) la découverte, l’autorisation, l’annonce de casting et deux demandes indépendantes ; ce test ne remplace pas le média WebRTC entre deux PC physiques.

### Découverte avec deux instances

- lancer les ports `47890` et `47892` sur le même PC ;
- vérifier `GET /api/peers` sur chaque instance ;
- vérifier que chaque réponse contient l’autre instance avec un âge inférieur à quelques secondes ;
- arrêter une instance et vérifier qu’elle disparaît après expiration de l’annonce.

### Parcours navigateur

- ouvrir chaque instance dans un navigateur ;
- lancer une demande de partage vers l’autre participant ;
- refuser puis accepter la demande pour vérifier le consentement ;
- partager une fenêtre et vérifier la vidéo ;
- vérifier qu’aucune piste audio n’est créée ;
- arrêter la session depuis l’émetteur.

### Parcours casting multi-spectateurs

- sur le caster, démarrer une diffusion sans sélectionner de pair et vérifier le rôle `ÉMETTEUR · CAST` ;
- sur le streamer, attendre l’annonce `Diffusion disponible`, demander le flux et vérifier que la demande apparaît côté caster ;
- accepter puis refuser deux demandes distinctes ;
- accepter deux spectateurs et vérifier le compteur, la liste et le schéma caster → spectateurs ;
- révoquer un seul spectateur et vérifier que l’autre session continue ;
- arrêter la diffusion et vérifier la disparition de l’annonce sur le LAN et la fermeture de toutes les sessions.

### Parcours simplifié et reprise automatique

- démarrer la diffusion sur le PC B ;
- cliquer sur « Regarder » depuis le PC A, depuis la découverte puis depuis « Diffusions disponibles » ;
- vérifier que le PC B reçoit une seule demande d’autorisation et que le PC A ne reçoit pas de second bouton « Accepter » pour l’offre `cast-viewer` correspondante ;
- simuler ou provoquer une absence de première image, vérifier un seul événement `viewer-retry-requested`, puis vérifier la première image ou le diagnostic final ;
- injecter une offre sans demande locale, avec un autre `sessionId`, un autre pair, un rôle absent ou une demande expirée : aucune auto-acceptation ne doit se produire.

## Matrice à exécuter réellement

### Première étape validée : Windows–Windows

Le premier parcours physique porte sur deux PC Windows. Il doit confirmer la découverte, le consentement de partage et le flux vidéo sans audio, sans exiger une seconde machine Linux.

| Émetteur | Spectateur | À vérifier |
|---|---|---|
| Windows | Windows | capture, découverte, flux local |

### Étape d’interopérabilité ultérieure

Les parcours Linux restent à exécuter après la première validation Windows–Windows.

| Émetteur | Spectateur | À vérifier |
|---|---|---|
| Windows | Linux | interopérabilité du navigateur et du flux |
| Linux | Windows | capture, découverte, flux local |
| Linux | Linux | capture, découverte, flux local |

## Mesures à ajouter après le premier parcours

- délai entre l’offre et la première image ;
- stabilité de la session pendant cinq minutes ;
- comportement avec texte, code, vidéo et animation ;
- consommation CPU et débit réseau ;
- comportement avec pare-feu Windows et profils Wi-Fi différents.
- corréler une interruption du flux avec les indicateurs affichés côté spectateur ; ces indicateurs sont diagnostiques et ne constituent pas encore un benchmark réseau.
- copier les logs de l’émetteur et du récepteur après une interruption, puis comparer le même identifiant de session.

Ces mesures ne sont pas déclarées réalisées tant qu’elles n’ont pas été exécutées et consignées.

## Exécution locale du 27 novembre 2026

- `npm run check` : réussi ;
- smoke test contrôlé : réussi pour le serveur HTTP, la réception d’une annonce UDP et l’expiration d’un participant ;
- persistance du nom visible : réussie après arrêt et redémarrage de l’agent avec un profil de test temporaire ;
- correctif de persistance : le profil utilisateur est indépendant du dépôt, l’ancien `work/profile.json` est migré et le nom enregistré reste prioritaire sur `EK_PEER_NAME` ;
- vérification réseau locale : l’agent écoute sur TCP `47890` et UDP `47891` ; le Wi-Fi `192.168.0.172` est actuellement classé Public et l’agent choisit l’adresse Radmin VPN `26.217.28.109` pour l’annonce ;
- aucune règle entrante ciblée Node/`47890`/`47891` n’a été trouvée ; le test physique Windows–Windows n’est donc pas encore confirmé ;
- diagnostic UDP : l’envoi direct et le broadcast dirigé `172.21.253.127` atteignent le PC B, alors que le broadcast général `255.255.255.255` ne permet pas la découverte dans la topologie de partage de connexion ;
- parcours WebRTC et matrice Windows/Linux : non exécutés dans cet environnement ;
- deux instances locales sur le même port UDP : non retenues comme preuve de découverte inter-PC, car le rebouclage du broadcast et le partage du socket ne reproduisent pas fidèlement deux machines physiques sous Windows.
- sélection automatique de l’interface et identité signée : vérifiées par `npm test` ; le cycle de vie start/stop de l’agent est vérifié par `npm run agent-test` ; la sélection physique sur plusieurs cartes et le jumelage utilisateur restent à valider sur les PC réels.
- enveloppe Electron : installateur NSIS généré et exécutable empaqueté vérifié sur `127.0.0.1:47890` ; audit de production `npm audit --omit=dev` : zéro vulnérabilité ; six alertes modérées restent dans les outils de développement Electron et doivent être traitées avant publication.
- pare-feu installateur : contrôle statique du script NSIS via `npm run installer-test` ; installation réelle et inspection des règles Windows restent à exécuter sur une machine de test dédiée.
- jumelage : autorisation, persistance de la clé publique et statut du pair vérifiés par `npm run profile-test` ; parcours complet sur deux PC et rotation de clé restent à exécuter.
- expiration : un signal horodaté à plus de 30 secondes est rejeté par `npm run profile-test`.
- capture Electron : test interactif Windows à exécuter après installation ; la sélection doit afficher les fenêtres/écrans et la session doit recevoir une piste vidéo.
- casting multi-spectateurs : implémentation locale vérifiée par `npm run check`, `npm run smoke`, `npm run casting-test` et `npm run ui-test` ; parcours physique Windows–Windows, deux spectateurs simultanés et révocation sélective restent à exécuter et consigner.
- compte rendu de test manuel : `docs/manual-casting-test.md` ; il doit être rempli avant la fusion de la branche fonctionnelle.
