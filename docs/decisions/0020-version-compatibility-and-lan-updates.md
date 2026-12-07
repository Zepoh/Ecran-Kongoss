# ADR-0020 — Compatibilité des versions et mises à jour LAN

- **Statut :** Adoptée
- **Date :** 2026-12-07
- **Périmètre :** découverte LAN, signalisation, compatibilité inter-versions et distribution Windows

## Contexte

Deux PC Écran-Kongoss peuvent avoir des versions applicatives différentes. Le numéro de version seul ne permet pas de savoir si leurs protocoles et fonctionnalités sont compatibles. Une mise à jour distribuée depuis le LAN peut aussi devenir un vecteur de compromission si un pair non fiable peut fournir ou faire exécuter un installateur.

## Décision

Écran-Kongoss séparera la version applicative de la version du protocole réseau. Chaque annonce et chaque échange de capacité pourra indiquer :

- la version de l’application ;
- la version du protocole ;
- les versions de protocole minimale et maximale acceptées ;
- les capacités optionnelles supportées.

Les pairs négocieront la plus haute version commune compatible et un sous-ensemble de capacités commun. Une fonctionnalité inconnue devra être ignorée proprement. Une session sera refusée avec un message explicite lorsqu’aucune version commune sûre n’existe.

La compatibilité rétroactive sera limitée et documentée, par exemple les deux dernières versions majeures du protocole. Une version applicative ne pourra pas imposer seule un protocole ancien vulnérable : les versions minimales de sécurité et les règles anti-downgrade primeront.

La mise à jour depuis le LAN est une phase ultérieure et optionnelle. Elle devra télécharger un paquet signé par l’éditeur, vérifier sa signature et son hash, demander une confirmation explicite et séparer téléchargement, vérification et installation. Aucun exécutable fourni par un pair ne sera lancé automatiquement. Le pair source devra être explicitement autorisé ; la découverte UDP ne suffira jamais à autoriser une mise à jour.

## Ordre d’implémentation

1. Définir le schéma de capacités et les règles de compatibilité.
2. Ajouter l’annonce de version/protocole et l’affichage de l’état de compatibilité.
3. Ajouter la négociation dans la signalisation, avec tests entre versions simulées.
4. Définir et tester la politique de fin de support et d’anti-downgrade.
5. Stabiliser la signature des installateurs et la chaîne de publication.
6. Étudier ensuite le téléchargement LAN vérifié, sans installation automatique.

## Sécurité et limites

La version annoncée est une information déclarative, pas une preuve d’identité. Les messages doivent rester associés à l’identité cryptographique du pair autorisé et être validés selon leur taille, leur version et leurs capacités. Une annonce falsifiée ne doit pas permettre de partager un écran, d’accéder aux API locales ou de distribuer un binaire.

Une mise à jour LAN ne sera pas considérée comme prête tant que la signature, la révocation ou l’expiration des clés de signature, la protection contre le downgrade, l’intégrité du fichier temporaire, le consentement et la reprise après échec n’auront pas été testés.

## Conséquences

- Le protocole devient évolutif sans dépendre strictement du numéro de version de l’application.
- L’interface peut expliquer une incompatibilité avant de lancer une session.
- Les versions anciennes restent utilisables seulement dans la plage explicitement supportée.
- La distribution LAN apporte du confort mais ne doit pas devenir un mécanisme de confiance implicite.
