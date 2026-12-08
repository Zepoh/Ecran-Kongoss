# Architecture proposée — PoC 0.1

## Statut

Ce document décrit le premier socle implémenté. Les contraintes produit viennent des documents de référence ; la pile de découverte et de signalisation décrite ici reste une proposition à expérimenter.

Les décisions de protocole sont suivies dans `docs/decisions/`. Les règles de branches et de validation sont dans `docs/versioning.md`.

## Contraintes reprises des références

- Le LAN est prioritaire et le PoC doit pouvoir fonctionner sans Internet.
- Le partage est volontaire, contrôlable et distinct de la simple découverte d’un participant.
- Le premier noyau porte sur la découverte, le partage d’écran ou de fenêtre et la consultation.
- L’audio, le Relay Mode, le design final et les automatisations avancées restent hors du premier noyau.
- Windows est un contexte de référence pour certaines fonctions, mais la solution doit rester interopérable avec Linux.

## Choix de PoC

Chaque PC exécute la même petite application Node.js :

1. un serveur HTTP local sert l’interface et les API ;
2. un agent UDP diffuse périodiquement l’identité du PC sur le LAN, à la fois sur le broadcast général et sur le broadcast dirigé de l’interface annoncée, puis écoute les annonces voisines ;
3. les agents échangent les messages de signalisation WebRTC par HTTP local ;
4. les navigateurs établissent ensuite un flux vidéo WebRTC direct entre l’émetteur et le spectateur ;
5. `getDisplayMedia` demande au système et au navigateur le choix explicite de l’écran ou de la fenêtre ;
6. la capture est créée sans piste audio ;
7. l’état « diffusion disponible » est ajouté aux annonces UDP et à la liste des participants ;
8. le caster conserve une capture et crée une connexion WebRTC indépendante pour chaque spectateur autorisé.

## Compatibilité inter-versions

La version de l’application et la version du protocole sont distinctes. Les annonces LAN et les messages de signalisation exposent la version du protocole, la plage minimale/maximale acceptée et les capacités optionnelles. Avant toute session, les deux agents déterminent la plus haute version commune sûre et les capacités communes. Une capacité inconnue est ignorée ; aucune version commune sûre entraîne un refus explicite avec une indication de mise à jour. Le protocole v1 est implémenté dans la version 0.6.0.

La découverte annonce ces informations mais ne constitue pas une preuve d’identité. La négociation et l’accès au flux restent soumis au jumelage, à l’autorisation et à la validation cryptographique du pair.

Le prototype n’utilise donc pas de serveur distant pour le parcours local. Le serveur HTTP de chaque PC joue uniquement le rôle d’agent local et de relais de signalisation, pas de relais média.

## Flux principal

```text
PC-A / navigateur                         PC-B / navigateur
      |                                          |
      |  API locale + agent UDP                  |  API locale + agent UDP
      |------ découverte UDP sur le LAN ---------|
      |                                          |
      |-- diffusion disponible ------------->    |
      |<-- demande de consultation ----------    |
      |-- offre WebRTC -> agent B -> file locale |
      |<- réponse WebRTC <- agent B <- navigateur|
      |                                          |
      |========= flux vidéo WebRTC direct ======|
```

Une diffusion peut être active sans spectateur. Chaque nouvelle demande est présentée au caster ; après acceptation, une connexion et une session sont créées pour ce spectateur uniquement. Une révocation ou un arrêt envoie une notification de fin et ferme la connexion concernée sans arrêter les autres spectateurs.

## Limites connues

- La découverte UDP dépend du réseau local et peut être filtrée par certains points d’accès Wi-Fi ou mécanismes de partage de connexion ; le broadcast dirigé réduit cette limitation sans remplacer un vrai réseau local commun.
- Le navigateur ne découvre pas directement les hôtes : l’agent Node.js local fait cette adaptation.
- Le PoC suppose une instance active par PC et un navigateur compatible.
- La signalisation n’est pas authentifiée dans cet incrément ; elle ne doit pas être exposée à Internet.
- Le flux direct peut échouer si les pare-feu, profils réseau ou politiques navigateur bloquent le trafic local.
- Aucune capacité de relais, de mesure de performance ou de bascule Internet n’est prétendue fonctionnelle.
- L’annonce d’une diffusion ne vaut pas autorisation : le pair doit être autorisé et le caster doit accepter la demande avant l’ouverture du média.
- Le test de connectivité TCP de l’agent ne suffit pas à prouver qu’un flux WebRTC peut passer : le média utilise aussi des candidats UDP temporaires et des états ICE. Le diagnostic doit distinguer ces niveaux et ne doit pas conclure à un besoin d’Internet uniquement à partir d’un échec WebRTC.
- Le numéro de version affiché par un pair ne suffit pas à déterminer la compatibilité ; le protocole et les capacités négociées font foi.

## Évolution éventuelle

Après les tests réels Windows/Linux, comparer cette approche à mDNS/DNS-SD, à une signalisation centralisée locale et à une architecture SFU. Aucun de ces choix n’est validé par ce PoC.

La mise à jour depuis le LAN reste hors du noyau. Elle ne pourra être étudiée qu’après la négociation de protocole, la signature vérifiable des installateurs et une politique anti-downgrade documentée.
