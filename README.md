# Écran-Kongoss — partage vidéo direct sur le LAN

Écran-Kongoss permet à des collègues présents sur le même réseau local de partager volontairement un écran ou une fenêtre et de regarder le flux vidéo directement entre PC, sans audio et sans serveur Internet.

## En quelques secondes

- **Problème résolu :** partager rapidement un écran entre PC d’un même LAN, avec consentement explicite et diagnostics locaux.
- **Pour qui :** équipes, salles de réunion, support de proximité et postes Windows connectés au même réseau.
- **État réel :** le protocole v1, la découverte, l’autorisation, le partage WebRTC, la compatibilité simulée et l’installeur Windows sont implémentés. Le partage Windows–Windows a déjà fonctionné sur des réseaux essayés ; la validation physique de chaque version et de chaque réseau reste distincte.
- **Installation :** télécharger l’installeur Windows dans [GitHub Releases](https://github.com/Zepoh/Ecran-Kongoss/releases), vérifier le SHA-256 indiqué dans la release, puis installer sur les deux PC. Les visiteurs n’ont pas besoin de compiler le projet.

La version publiée de référence est **0.7.0**. Consultez les [notes de release 0.7.0](docs/releases/0.7.0.md), la [matrice de compatibilité](docs/compatibility-matrix.md) et la [checklist de release](docs/release-checklist.md).

## Parcours utilisateur

1. Installer Écran-Kongoss sur le PC A et le PC B, puis vérifier que les deux PC sont sur le même réseau local.
2. Autoriser le pair découvert sur chaque PC ; la découverte seule ne donne aucun accès à l’écran.
3. Sur le **PC B**, cliquer sur **Diffuser mon écran** et choisir un écran ou une fenêtre.
4. Sur le **PC A**, cliquer sur **Regarder** dans la diffusion disponible.
5. Sur le **PC B**, cliquer sur **Accepter**.

Après cette autorisation unique, le PC A accepte automatiquement l’offre vidéo correspondant à sa demande. Une offre spontanée ou qui ne correspond pas au pair et à la session attendus reste bloquée ou demande une confirmation manuelle. Si aucune première image n’arrive, une seule nouvelle tentative est faite automatiquement.

Hors plein écran, le titre, la vidéo et les commandes restent visibles. En plein écran, les commandes et le défilement sont masqués ; **Espace** met en pause ou reprend, et **Échap** ou un double-clic sort du plein écran.

## Compatibilité réseau

Chaque annonce LAN et chaque signal signé peut indiquer :

- la version de l’application ;
- la version du protocole ;
- la version minimale et maximale acceptée ;
- les capacités supportées.

L’interface affiche **Compatible**, **Compatible avec limites**, **Mise à jour recommandée** ou **Incompatible**. Le numéro d’application ne remplace pas la négociation du protocole ; voir [docs/compatibility-matrix.md](docs/compatibility-matrix.md).

## Installation Windows sans compilation

1. Ouvrir [GitHub Releases](https://github.com/Zepoh/Ecran-Kongoss/releases).
2. Télécharger `Écran-Kongoss Setup 0.7.0.exe` et vérifier le SHA-256 affiché dans la release.
3. Installer sur les deux PC et accepter les règles pare-feu limitées à Écran-Kongoss et au profil réseau privé.
4. Ouvrir l’application depuis le menu Démarrer.

L’installeur configure TCP `47890` pour l’agent, UDP `47891` pour la découverte et les ports UDP média WebRTC temporaires, toujours limités à l’exécutable et au profil privé. Le profil public n’est pas ouvert.

Pour désinstaller : **Paramètres Windows → Applications → Applications installées → Écran-Kongoss → Désinstaller**. Les règles pare-feu créées par l’installeur sont supprimées ; les profils et logs utilisateur peuvent rester pour préserver le diagnostic.

Le guide complet est dans [docs/install-windows.md](docs/install-windows.md).

## Limites connues

- La vidéo réelle Windows–Windows doit être validée séparément pour la 0.7.0 et pour les combinaisons inter-versions.
- La matrice simulée ne prouve pas à elle seule le passage UDP sur un réseau physique.
- L’installeur n’est pas encore signé Authenticode ; Windows peut afficher un avertissement SmartScreen.
- Audio, Relay Mode et multibureau Windows restent hors du noyau livré.
- La mise à jour depuis le LAN n’est pas encore activée : elle viendra après signature, vérification d’intégrité, anti-downgrade et confirmation explicite.

Ne présentez jamais une découverte UDP, un test TCP ou une session simulée comme la preuve d’une première image reçue. Pour une panne, conserver les logs locaux des deux PC et noter la version, le réseau et le scénario.

## Développement

Pré-requis : Node.js 20 ou plus récent.

```text
npm install
npm start
```

Ouvrir `http://localhost:47890`. Pour lancer l’enveloppe Electron :

```text
npm run desktop
```

Contrôles principaux :

```text
npm test
npm run package:windows
```

Le script de démonstration sur deux PC physiques est dans [docs/demo-video-script.md](docs/demo-video-script.md). Le formulaire de retour externe est dans [docs/external-feedback-form.md](docs/external-feedback-form.md). L’environnement de validation à deux boucles est décrit dans [docs/dual-loop-validation.md](docs/dual-loop-validation.md).

## Retours et contribution

Avant une annonce plus large, le projet doit recueillir cinq retours indépendants issus d’essais réels, notamment sur l’installation, la découverte, la première image, le plein écran, l’arrêt et la désinstallation. Les testeurs peuvent répondre à l’[appel public pour cinq retours](https://github.com/Zepoh/Ecran-Kongoss/issues/1) ou utiliser le [modèle de retour GitHub](.github/ISSUE_TEMPLATE/feedback.md), sans publier de noms, adresses IP, SSID, clés ou captures sensibles.

`npm test` vérifie automatiquement la boucle locale à deux agents. La commande `npm run external-validation-gate` reste volontairement bloquante jusqu’à ce qu’un manifeste anonymisé contienne les preuves physiques, la vidéo et cinq retours.

Voir [CONTRIBUTING.md](CONTRIBUTING.md), [docs/test-plan.md](docs/test-plan.md) et [docs/release-checklist.md](docs/release-checklist.md).

## Licence proposée

La recommandation est **Apache License 2.0 (Apache-2.0)** : elle facilite la redistribution et l’usage commercial, tout en demandant de conserver les avis de copyright, la licence et les notices d’attribution. Le projet doit encore confirmer le titulaire des droits et le nom à inscrire avant d’ajouter `LICENSE` et `NOTICE` comme déclaration juridique officielle. La proposition détaillée est dans [docs/licensing.md](docs/licensing.md).
