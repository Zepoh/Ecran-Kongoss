# Reprise du développement — 7 décembre 2026

## Projet et environnement

- Dépôt : https://github.com/Zepoh/Ecran-Kongoss
- Dossier : `D:\Projets\ecran-kongoss-developpement`.
- Version de cette livraison : **0.6.0**.
- Installeur local : `dist\Écran-Kongoss Setup 0.6.0.exe` (les artefacts dist sont ignorés par Git ; un git pull ne les télécharge pas).
- Branche de travail de cette tranche : `codex/protocol-compatibility` ; branche d’intégration : `codex/fix-ssid-retrieval`.
- Branche précédente : `codex/manual-network-interface-selection`.
- Préserver le dossier non suivi `test utilisateur/` : il appartient à l’utilisateur.

## Références

Lire la documentation locale, notamment README.md, docs/architecture.md, docs/roadmap.md, docs/versioning.md et docs/decisions/. Ne pas traiter une proposition ou une expérimentation comme une décision validée.

Documents Google Docs de référence actifs :

1. Note conceptuelle V0.5 : https://docs.google.com/document/d/1xm95OGCi78DCpZFxSEazTlKSCyF2yNWmKXT09IDFER0/edit
2. Présentation : https://docs.google.com/document/d/1BeS6k74qWzJ2B_lGl-7wLJ6bl4tuCK3i0x22q5wVG_c/edit
3. Glossaire : https://docs.google.com/document/d/1c-uAPGL-63s4OZ3Ja7mmPi_yDn1lhLwEmGU2nH04854/edit
4. Registre des décisions : https://docs.google.com/document/d/1VTRNSMmjuVf8YnotV2usQTdaThKZsrjG6eNxXAO58oo/edit

Dossier Drive : https://drive.google.com/drive/folders/1ll8fNfojeoSQTaZ5X_RMHVSiCYfsxtIM
Maquette Figma : https://www.figma.com/design/ZK227NiruCsdlTemfuBzq0/Ecran-Kongoss?node-id=0-1

## Produit et parcours validé par l’utilisateur

Écran-Kongoss est LAN First, Internet When Necessary. Le noyau couvre découverte, autorisation, capture d’écran/fenêtre et consultation vidéo sans audio. Electron est approuvé pour la distribution Windows ; préserver l’interopérabilité protocolaire avec Linux. Les premiers tests réels se font Windows–Windows.

Un émetteur démarre une diffusion même sans spectateur. Il accepte ou refuse chaque demande de consultation, voit le nombre et la liste des spectateurs ainsi qu’un schéma et peut révoquer leur accès. Le spectateur demande un flux annoncé par un pair autorisé. La découverte n’accorde aucun accès à l’écran. Les noms et préférences doivent survivre aux rechargements et aux mises à jour.

Les logs concernent les deux rôles, restent locaux, s’exportent volontairement et expirent après 24 h. Les diagnostics doivent distinguer découverte UDP, disponibilité TCP et transport WebRTC. Une connectivité TCP réussie ne valide pas le flux vidéo.

## Historique utile

Le flux a fonctionné dans les deux sens et a été observé fluide par l’utilisateur avec le premier parcours. La tranche de gestion de diffusion/multi-spectateurs a ensuite rencontré des problèmes réels. Les derniers problèmes réseau concernaient des adresses périmées, des cartes VPN et des identités différentes à une adresse annoncée. Ne jamais coder un correctif pour une seule adresse privée. Ne jamais remplacer silencieusement l’identité autorisée par celle du service qui répond.

Le nouvel installateur Electron avait initialement une capture « Not supported », corrigée par un gestionnaire explicite de sélection de source. Le plein écran a connu plusieurs régressions : conserver un essai réel dans le plan de test. Ne pas déclarer les tests inter-PC ou hors Internet réussis sur la seule base de tests unitaires.

La version 0.2.0 a repris les couleurs et la coque visuelle Figma tout en conservant le parcours métier existant. L’utilisateur a signalé un rendu incorrect. La 0.2.1 corrige la grille (titre comprimé/bouton étiré), la fausse barre de fenêtre, l’aide et le statut réseau trop affirmatif. Voir docs/ui-review-0.2.1.md. Le menu natif Electron est masqué par défaut (Alt le rappelle), la vraie barre Windows reste présente.

La version 0.3.0 ajoute l’actualisation réseau globale visible, la lecture locale du SSID de l’interface Wi-Fi active via `netsh`, un résumé de diagnostic toujours visible et sept étapes ordonnées jusqu’au transport WebRTC. Elle conserve les détails techniques dans une section repliable et retire de l’export les sondages automatiques répétitifs, tout en gardant les actualisations manuelles et les événements utiles.

La version 0.4.0 sélectionne automatiquement l’interface IPv4 portant la route par défaut active, puis permet de choisir manuellement une autre interface IPv4 candidate depuis le diagnostic local. Le mode manuel reste réversible et revient automatiquement au meilleur choix si l’interface sélectionnée disparaît.

La version 0.4.1 corrige la récupération du SSID après installation : `netsh.exe` est appelé par chemin absolu et une lecture de profil de connexion Windows est utilisée en repli. Une erreur technique de commande n’est plus affichée comme nom du réseau.

La version 0.5.0 adapte la coque de l’application au parcours Figma en trois étapes : configuration réseau, découverte et partage. Elle conserve les API LAN/WebRTC existantes, affiche le contexte réseau réel dans l’en-tête, regroupe les participants selon leur autorisation, ajoute l’état vide de découverte, affiche un aperçu et les paramètres réels de la diffusion, ajoute la pause locale de lecture et lance un premier test TCP automatique à la détection d’un nouveau pair. Les tests TCP ultérieurs restent manuels.

La version 0.5.1 avait tenté l’alignement Figma, mais le retour utilisateur a confirmé des écarts visuels et une exception Electron à la réouverture. Ne pas considérer ses anciens tests de disposition comme une preuve de fidélité.

La version 0.5.2 reprend les six écrans depuis leurs contextes Figma détaillés (38:2, 30:2, 17:40, 17:77, 64:443 et 64:452). Manrope, Inter et les SVG sont embarqués hors ligne. Le diagnostic ne déploie que le premier contrôle non résolu ; les autres preuves restent dans les détails. L’aide et les journaux retrouvent leur carte, la diffusion active remplace le lancement, le titre annoncé est éditable et le lecteur distant occupe la largeur prévue. L’identité, l’autorisation, la révocation, les états et les mesures restent réels, sans données de maquette dans l’application.

La réouverture ne réutilise plus une BrowserWindow détruite : référence effacée à la fermeture, création concurrente mutualisée, callbacks protégés et arrêt borné à trois secondes. Une réouverture demandée pendant l’arrêt provoque une relance après celui-ci. Voir docs/ui-review-0.5.2.md pour les preuves et limites.

La version 0.5.3 conserve les trois étapes accessibles depuis le partage, la diffusion et la réception. La carte des journaux retrouve « Vous pouvez cliquer ici pour plus d’informations ». Ce lien et « Aide » ouvrent la même page dédiée provisoire ; sa maquette et son contenu restent à concevoir avec l’utilisateur. Le retour restaure l’écran précédent, le focus et la position de défilement ; naviguer ne détruit pas les flux en cours. Les étapes permettent aussi de quitter l’aide.

La version 0.5.4 aligne les commandes de chaque participant découvert selon la maquette Figma, rend « En diffusion » visible près de l’action de lecture et distingue visuellement le dernier octet des adresses IPv4. Le lecteur distant demande le plein écran sur le lecteur complet, conserve les commandes et utilise le plein écran intégré si les API natives sont refusées. L’utilisateur a confirmé un partage vidéo réel entre deux PC Windows ; plein écran matériel, autres branches du parcours et scénarios réseau alternatifs restent à essayer.

La version 0.5.5 ajoute un pont IPC sécurisé vers la fenêtre Electron pour le vrai plein écran Windows, tout en gardant le secours intégré au lecteur. La reprise de lecture marque son intention avant l’événement `playing`, ce qui évite une course d’état. Les diagnostics enregistrent désormais les candidats ICE générés, soumis et relayés, l’état du transport choisi, la piste capturée et les compteurs vidéo émis/reçus/décodés. Les détails réseau incluent le SSID de l’interface Wi-Fi, la catégorie de profil Windows, la route et l’interface locale. Le journal PC B contient une session réussie le 6 décembre sur `192.168.1.135` : ICE connecté et première image en 1920×1200. Pour l’échec du 7 décembre, PC B est sur `172.21.253.80`, PC A sur `172.21.253.2`, les sondes TCP de l’agent répondent en 31–320 ms, l’offre et la réponse sont relayées et PC B rassemble deux candidats ICE locaux. Après cela, le journal ne montre aucun passage ICE à `checking`/`connected` ni première image. La plage d’adresses différente concorde avec un changement de réseau; l’ancien journal ne suit pas les candidats distants ni l’encodage sur PC A, donc ne permet pas d’identifier si la signalisation ICE, le filtrage UDP ou l’émission est en cause.

Le 7 décembre, l’utilisateur a confirmé qu’un partage vidéo fonctionne maintenant sur le réseau courant, avec une image reçue et un spectateur connecté. La version 0.5.6 rend les contrôles TCP et WebRTC dynamiques : ils utilisent les tests ciblés, les signaux réellement livrés, les états ICE/connexion, l’arrivée de la piste et la confirmation de la première image. Les états se rafraîchissent après changement d’interface, découverte, autorisation/révocation, test TCP, demande/acceptation/refus, démarrage/arrêt, échec et première image. ICE établi sans image est affiché « À vérifier » ; après un arrêt normal, WebRTC revient à « En attente ». La lecture du profil réseau Windows convertit également explicitement ses valeurs enum en texte pour éviter les champs `null` du journal.

La version 0.5.7 remplace l’icône détaillée par un pictogramme à fort contraste : moniteur blanc, « K » turquoise et fond bleu arrondi. La source est `src/public/assets/ecran-kongoss-logo.svg`; le PNG 1024×1024 est utilisé comme icône Windows par electron-builder. Le pictogramme a été inspecté à 16, 24 et 32 px sur fond sombre.

La version 0.5.8 reprend dans l’écran de découverte le rappel de la maquette Figma sur le réseau commun et les adresses LAN. L’adresse affichée est désormais celle du PC local, fournie par l’identité réseau annoncée, et non un exemple codé en dur. L’analyse croisée des journaux PC A (`172.21.253.2`) et PC B (`172.21.253.80`) montre une session 0.5.5 réussie : les candidats ICE des deux côtés sont relayés et une paire UDP est sélectionnée. Les deux sessions 0.5.7 échouent après l’offre et la réponse : les candidats de PC B arrivent sur PC A, mais le candidat de réponse de PC A échoue avec `Peer unavailable` et n’est pas reçu par PC B. Le correctif attend désormais la fin du rassemblement ICE avant de relayer l’offre ou la réponse, conserve les candidats pour un relais complémentaire après cette signalisation et journalise l’hôte, le port et l’erreur de livraison côté agent. Cela réduit la course observée sans constituer encore une validation inter-PC de 0.5.8.

La version 0.5.9 ajuste le lecteur vidéo : le plein écran masque le titre, l’état et les commandes, désactive le défilement et accepte Espace pour pause/reprise ainsi qu’Échap ou le double-clic pour sortir. Hors plein écran, la vidéo est contrainte par la hauteur disponible afin de garder le titre et les commandes visibles dans la fenêtre.

La stratégie validée pour les prochaines versions est enregistrée dans ADR-0020 : annoncer version applicative, version de protocole et capacités ; négocier une compatibilité sûre ; limiter la rétrocompatibilité ; puis seulement étudier une mise à jour LAN vérifiée par signature, hash, autorisation explicite et protection anti-downgrade. La négociation de protocole est prioritaire avant l’alpha ; la mise à jour LAN est postérieure à la chaîne d’installation signée.

La version 0.6.0 implémente la première tranche de cette stratégie : le protocole v1 annonce sa version, sa plage acceptée et ses capacités dans `/api/info`, les annonces UDP et les messages de signalisation. Les pairs sont classés selon leur compatibilité ; les pairs anciens sans métadonnées restent utilisables mais sont signalés comme nécessitant une mise à jour ; une signalisation vers un protocole incompatible est refusée.

La version 0.7.0 applique ADR-0021 au parcours vidéo : PC B reste le seul point d’autorisation, PC A accepte automatiquement une offre `cast-viewer` uniquement si elle correspond à son clic « Regarder », et une seule reprise est demandée après absence de première image. L’installeur ajoute une règle UDP média WebRTC limitée à l’exécutable et au profil privé, en plus des règles TCP 47890 et UDP découverte 47891. Les signaux non correspondants restent manuels ou rejetés. Cette tranche est couverte par les contrôles statiques et les tests locaux ; aucune réussite inter-PC 0.7.0 ne doit être déclarée avant installation et essai réel sur les deux PC.

La règle d’installation couvre TCP 47890, UDP 47891 et, depuis 0.7.0, les ports UDP média WebRTC temporaires. Les trois règles sont limitées à l’exécutable et au profil privé, sont supprimées à la désinstallation et n’ouvrent pas le profil public. L’inspection interactive de l’installation reste obligatoire.

## Vérifications et limites

- `npm test` couvre syntaxe, smoke, protocole de diffusion, cycle agent, script installateur, profils/logs et assertions structurelles UI.
- Pour 0.5.4, `npm test`, `npm run ui-test` et `npm run visual-test` passent. Le test visuel exécute les fonctions d’affichage de production sur sept états et six largeurs (1440, 1280, 1024, 900, 680, 390), avec polices et SVG locaux ; captures dans work/ui-review-0.5.4/. Il vérifie les allers-retours entre les étapes et l’aide, l’état plein écran natif/secours simulé et la conservation des pistes vidéo simulées.
- La livraison 0.5.5 a été préparée à partir des journaux PC B ; aucune exécution de tests dans le dépôt n’est revendiquée pour cette tranche. L’utilisateur a confirmé un partage réel après cette livraison.
- Pour 0.5.6, les contrôles sont liés aux transitions réellement observées dans chaque instance. La nouvelle version doit encore être installée pour confirmer sur les deux PC que l’écran se met à jour aux moments attendus.
- Pour 0.5.7, l’aperçu de l’icône a été vérifié à 16, 24 et 32 px. La version présente dans `app.asar`, la présence exacte du PNG/SVG et l’icône 32×32 intégrée à l’exécutable Windows ont été vérifiées. Aucun test automatisé n’est ajouté ou lancé dans cette tranche.
- Pour 0.6.0, `npm test`, `npm run visual-test` et l’installeur Windows passent après correction du double Electron du test de cycle de vie pour Node.js 24. La compatibilité simulée v1 est couverte ; la matrice inter-versions sur deux installations Windows reste à confirmer.
- `npm run desktop-lifecycle-test` vérifie les courses à la réouverture ; `electron test/desktop-smoke.cjs` démarre puis ferme le vrai main Electron avec un profil et des ports isolés.
- `npm run package:windows` génère l’installeur NSIS local.
- Les captures vérifient la disposition, pas les états d’une session réseau réelle.
- L’utilisateur a confirmé un partage réel Windows–Windows sur plusieurs essais, dont un partage réussi le 7 décembre. Ne pas généraliser ce succès à tous les réseaux. Après installation de 0.5.9, vérifier l’adresse LAN affichée, les contrôles TCP/WebRTC pendant un partage actif puis après son arrêt, ainsi que le plein écran sans défilement, Espace, Échap, double-clic et la visibilité hors plein écran.
- Le paquet n’est pas signé. La mesure mémoire, les tests Linux, le fonctionnement hors Internet reproductible et le durcissement sécurité restent dans la feuille de route.

## Règles de travail

Une fonctionnalité importante a sa branche dédiée, ses commits ciblés et une fusion en fin de développement. Ne pas laisser des changements terminés non commités. Pousser les avancées sur le dépôt distant. Incrémenter la version pour chaque livraison significative : patch pour correctifs, mineur pour évolution importante. La version doit figurer dans le setup, le titre, le pied de page et les logs de démarrage navigateur.

Ne pas oublier **MW — multibureau Windows** dans l’expérience cible et les plans d’attaque. C’est une expérimentation future, pas une fonctionnalité livrée. Export/import sûr de configuration et OCR à la demande sont aussi inscrits plus tard dans la roadmap. Audio et Relay Mode restent hors noyau.

## Prochaine action

Installer 0.7.0 sur PC A et PC B. Vérifier l’adresse LAN affichée sur chaque PC, les états diagnostics, le test TCP, le parcours en trois actions, l’absence de seconde confirmation côté A, la première image, la reprise automatique unique, l’arrêt du flux, le plein écran sans scroll ni commandes, Espace, Échap, double-clic et la visibilité du titre/lecteur/commandes hors plein écran. Vérifier aussi les quatre états de compatibilité avec des pairs de versions différentes et inspecter les trois règles pare-feu, dont UDP média WebRTC, exclusivement sur le profil privé. Pour la session vidéo, comparer `ice-candidate-forwarded`/`ice-candidate-received`, `ice-transport-summary`, `video-outbound-progress`, `video-first-frame-timeout`, `viewer-retry-requested` et `video-first-frame-retry-exhausted` dans les deux journaux. Ne pas confondre découverte UDP ou TCP réussis avec un transport vidéo établi. La mise à jour LAN signée reste à concevoir après validation réelle de la compatibilité. Préserver le dossier non suivi `test utilisateur/` et les identités cryptographiques existantes. La future maquette de la page d’aide reste attendue.
