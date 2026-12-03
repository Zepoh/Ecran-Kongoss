# ADR-0018 — Coque UI Figma et diagnostic réseau réel

## Statut

Implémenté dans la branche `codex/ui-figma-shell-and-diagnostics`. Le multibureau Windows reste explicitement hors de cette tranche et sera traité dans une branche ultérieure.

## Contexte

Le fichier Figma propose six vues couvrant la découverte LAN, la préparation du partage, la demande, la diffusion, la consultation et le diagnostic. Le PoC possède déjà le parcours fonctionnel et les identifiants DOM utilisés par le protocole de casting. Remplacer ce parcours par des écrans statiques risquerait de perdre les états réels : autorisation, demande en attente, plusieurs spectateurs, révocation, perte réseau, première image et arrêt natif.

## Décision

- Conserver le parcours et les contrôles fonctionnels du PoC comme source de vérité.
- Adapter seulement la coque visuelle : en-tête compact, navigation locale, cartes d’état, badges de rôle, séparation des participants et des sessions, rappel de confidentialité.
- Conserver les identifiants DOM nécessaires au JavaScript et aux tests existants.
- Afficher distinctement `ÉMETTEUR · CAST`, `RÉCEPTEUR · STREAM` et `AUCUN PARTAGE`.
- Formuler les actions du point de vue de l’utilisateur local : demander un flux, accepter une demande, révoquer une session et arrêter sa diffusion.
- Présenter le diagnostic réel dans un panneau lisible : agent local, interface annoncée, participants connus et détail technique exportable.
- Ne pas présenter `Une fenêtre` ou `Un écran entier` comme une implémentation du multibureau Windows. Le multibureau fera l’objet d’une conception et de tests natifs séparés.

## Sécurité et limites

La modernisation UI ne modifie ni le protocole LAN, ni l’autorisation des pairs, ni la signalisation WebRTC. Les données de diagnostic restent locales et sont déjà soumises à la rétention de 24 heures. Le design Figma utilise des données d’exemple ; elles ne doivent pas être traitées comme des participants réels.

Le panneau de diagnostic indique l’état observé par l’agent local, mais il ne remplace pas un test réel entre deux PC. La validation Windows–Windows reste une étape manuelle avec deux installations.

## Vérification

- `npm run check` vérifie la syntaxe serveur et navigateur.
- `npm test` vérifie le protocole, l’agent, l’installateur, la persistance, les journaux et les contrôles UI.
- Un test manuel sur deux PC devra confirmer la lisibilité des états, la découverte, l’autorisation, le partage, la première image, le plein écran, la révocation et le diagnostic d’une adresse obsolète.
