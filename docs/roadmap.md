# Plan d’attaque et feuille de route

## Point de départ

Le PoC Windows–Windows est validé comme preuve fonctionnelle : découverte LAN, demande de partage, acceptation, flux vidéo WebRTC, première image, qualité, arrêt et logs ont été démontrés. Il n’est pas encore considéré comme reproductible sans assistance.

## Phase 0 — Référence et sécurité

- geler les critères du PoC ;
- reproduire plusieurs sessions Windows–Windows ;
- distinguer découverte, signalisation, ICE, lecture et arrêt ;
- appliquer le plan de sécurité et consigner les risques.

## Phase 1 — Noyau LAN robuste

- sélectionner automatiquement l’interface Wi-Fi ou Ethernet active ;
- ignorer VPN, cartes virtuelles, cartes déconnectées et adresses obsolètes ;
- conserver l’override réseau uniquement pour le développement ;
- gérer clairement port occupé, agent déjà lancé et réseau isolé ;
- tester Wi-Fi, partage de connexion et Ethernet.

## Phase 2 — Application desktop Electron

- intégrer l’agent et l’interface dans un processus contrôlé ;
- ouvrir automatiquement l’application ;
- empêcher plusieurs agents concurrents ;
- arrêter proprement l’agent à la fermeture ;
- conserver profils et logs hors du dossier d’installation ;
- fournir un paquet Windows installable et désinstallable ;
- préserver un protocole LAN/WebRTC indépendant du système d’exploitation.

Electron est une orientation de distribution Windows à expérimenter. Linux devra disposer de son propre paquet sans modifier le protocole général.

État : une enveloppe source minimale est créée, un installateur NSIS a été généré et l’exécutable empaqueté a démarré l’agent local lors d’un test contrôlé. La capture Electron dispose maintenant d’un gestionnaire explicite et d’un choix utilisateur de fenêtre/écran. L’installateur contient un script qui crée uniquement les règles TCP 47890 et UDP 47891 sur le profil privé et les retire à la désinstallation ; l’exécution réelle de l’installation et la vérification interactive Windows restent à réaliser. Le paquet signé et la mesure mémoire restent à réaliser. La chaîne de build présente six alertes npm modérées transitives à traiter avant publication.

## Phase 3 — Durcissement sécurité

- séparer API locale et endpoints LAN ;
- mettre en place le jumelage et l’autorisation des pairs ;
- authentifier les messages de session ;
- fermer les sessions expirées ;
- limiter les règles pare-feu ;
- signer installateur et mises à jour.

État : le jumelage local, la révocation, l’expiration des signaux et le blocage des signaux vers un pair non autorisé sont implémentés et couverts par les tests locaux. Les essais sur deux PC, la rotation de clé, les mises à jour signées et les tests d’abus restent à réaliser.

## Phase 3 bis — Compatibilité inter-versions

Cette phase doit être terminée avant l’alpha distribuable, car elle conditionne les mises à jour et les échanges entre installations conservées sur des versions différentes.

- séparer version applicative, version de protocole et capacités ;
- annoncer ces informations sur le LAN sans considérer l’annonce comme une preuve de confiance ;
- négocier la plus haute version commune sûre et les capacités communes ;
- afficher « compatible », « compatible avec limites », « mise à jour recommandée » ou « incompatible » ;
- ignorer proprement les champs et capacités inconnus ;
- définir une plage de rétrocompatibilité et un minimum de sécurité ;
- empêcher les downgrades vers un protocole vulnérable ;
- tester les combinaisons ancienne/nouvelle version avec des pairs simulés puis deux PC réels.

État : la version 0.6.0 annonce et expose ces métadonnées, classe les pairs et refuse les signaux vers un protocole incompatible. La matrice simulée est couverte par `npm run compatibility-test`. La validation avec deux installations Windows et la matrice inter-versions réelle restent à exécuter. L’ordre est volontaire : la compatibilité du protocole doit être stabilisée avant de distribuer une nouvelle version depuis le LAN.

## Phase 4 — Expérience métier

- rendre les rôles émetteur et récepteur évidents ;
- indiquer qui partage quoi et vers qui ;
- afficher source, état, qualité et erreurs ;
- conserver le diagnostic de connectivité et le plein écran simple ;
- limiter les choix utilisateur aux réglages compréhensibles.

### User flow à formaliser

Le parcours utilisateur devra être décrit et testé de bout en bout : ouverture de l’application, identification du PC, découverte des participants, autorisation du pair, choix de la source, demande de partage, acceptation, première image, consultation, plein écran, arrêt et retour à l’état disponible. Les erreurs réseau, le refus de capture et l’arrêt depuis l’interface native devront avoir un parcours compréhensible et journalisé.

### User flow détaillé après ouverture

#### Précondition commune

1. L’utilisateur ouvre Écran-Kongoss et vérifie le nom visible de son PC.
2. Les deux PC doivent être sur un réseau local compatible.
3. Chaque PC doit découvrir l’autre dans « Participants découverts sur le LAN ».
4. Les utilisateurs doivent autoriser le pair avant qu’une session vidéo puisse être établie.

Cette précondition concerne l’autorisation d’échanger un flux ; elle ne doit pas empêcher un utilisateur de préparer une diffusion locale avant qu’un spectateur soit connecté.

#### Parcours de l’émetteur — caster

- L’utilisateur peut démarrer une diffusion d’écran ou de fenêtre sans choisir immédiatement un PC spectateur.
- Il choisit la source et voit clairement que son PC est en mode « ÉMETTEUR · CAST », même si aucun spectateur n’est encore connecté.
- Pendant la diffusion, une nouvelle demande de consultation apparaît ; l’utilisateur peut l’accepter ou la refuser.
- L’utilisateur peut révoquer l’accès d’un spectateur ; cette révocation devra arrêter la session active concernée et être visible dans les logs.
- L’interface affiche le nombre et la liste des spectateurs connectés, ainsi qu’une représentation simple du PC émetteur et des PC qui consultent son flux.

Ces capacités sont maintenant implémentées dans la branche `feat/casting-session-management` : l’annonce de diffusion, les demandes entrantes, l’acceptation ou le refus, le suivi multi-spectateurs et la révocation sélective sont couverts par le code et les tests locaux. Le parcours Windows–Windows sur deux installations réelles, avec deux spectateurs simultanés, reste à exécuter avant de déclarer cette tranche validée.

#### Parcours du spectateur — streamer

- L’utilisateur voit qu’un PC autorisé signale une diffusion disponible.
- Il demande à consulter ce flux ; la demande est présentée à l’émetteur.
- Après acceptation, il reçoit l’image, voit la source, l’état, la qualité et le nom de l’émetteur.
- Il peut entrer et sortir du plein écran, puis arrêter sa consultation.

### Expérience multibureau Windows (MW)

Le multibureau Windows est une expérience cible à expérimenter après le noyau de partage : proposer un espace ou un bureau dédié à Écran-Kongoss pour consulter les collègues sans perturber le travail local. Cette piste devra préciser les actions autorisées, le retour vers le bureau de travail, la gestion de plusieurs écrans et les limites d’interopérabilité avec Linux. Elle ne doit pas bloquer le PoC initial et ne doit pas être présentée comme implémentée avant un prototype Windows documenté.

### Coque UI issue de la maquette Figma

La branche `codex/ui-figma-shell-and-diagnostics` reprend les repères visuels utiles de la maquette Figma sans remplacer le parcours fonctionnel du PoC : navigation locale, rôles cast/stream, participants, sessions, confidentialité et diagnostic réseau réel. La validation inter-PC de ces états reste manuelle et devra être réalisée avec deux installations Windows.

### Livraison 0.7.0 — parcours et reprise vidéo

La livraison 0.7.0 applique ADR-0021 : le PC B est le seul point d’autorisation de la consultation, le PC A auto-accepte uniquement l’offre WebRTC correspondant à son clic « Regarder », et une seule reprise automatique est tentée après absence de première image. L’installeur ajoute une règle UDP média WebRTC application-scoped sur le profil privé ; le profil public reste fermé. La validation physique Windows–Windows, l’inspection réelle des règles pare-feu et la comparaison inter-versions restent à exécuter.

## Phase 5 — Interopérabilité

Valider dans cet ordre : Windows–Windows, Linux–Windows, Windows–Linux, puis Linux–Linux. Pour chaque combinaison, tester découverte, autorisation, écran, fenêtre, première image, arrêt natif, redémarrage et logs.

## Phase 6 — Mesures réelles

Mesurer le délai de première image, le RTT, les pertes, le débit, le CPU, la mémoire et la stabilité sur cinq à quinze minutes. Les choix entre flux direct, relais, Electron et Tauri dépendront de ces mesures.

Le mode de débogage devra distinguer le test TCP de l’agent, la découverte UDP et la négociation ICE/WebRTC. Une cartographie simplifiée affichera les interfaces candidates, l’adresse annoncée, les pairs découverts, les ports utiles et les états ICE, sans exporter le contenu vidéo ni les candidats réseau complets.

## Phase 7 — Alpha contrôlée

Livrer un installateur signé, un guide utilisateur, un guide de diagnostic, une matrice de compatibilité, une procédure de collecte volontaire des logs et une version Git identifiable. Vérifier que les anciennes versions hors support affichent une incompatibilité compréhensible. Aucun ajout d’audio, de Relay Mode ou d’AD Mode ne doit bloquer cette étape.

## Phase 7 bis — Mise à jour LAN vérifiée

Après stabilisation de la compatibilité et de la chaîne de signature :

- publier des métadonnées signées indiquant version, protocole, hash et exigences minimales ;
- permettre à un PC explicitement autorisé de proposer un téléchargement depuis le LAN ;
- télécharger d’abord dans un fichier temporaire, puis vérifier signature et hash ;
- demander confirmation avant installation et conserver un retour arrière sûr ;
- refuser tout paquet non signé, expiré, révoqué, modifié ou inférieur au minimum de sécurité ;
- ne jamais lancer automatiquement un exécutable reçu du LAN.

Cette phase n’est pas un prérequis pour le premier partage vidéo compatible ; elle vient après la négociation de protocole et la distribution Windows signée.

## Phase 8 — Actions avancées et compréhension du flux

Cette phase est volontairement placée après la stabilisation du PoC et de la première distribution. Les éléments ci-dessous sont des propositions fonctionnelles à expérimenter ; ils ne font pas partie du noyau actuel.

### Catalogue d’actions à prévoir

- partager un écran ou une fenêtre, accepter ou refuser une demande, arrêter une session et basculer en plein écran ;
- autoriser, révoquer ou réinitialiser un pair ;
- tester la connectivité, afficher la qualité du flux et copier ou télécharger les logs ;
- activer un mode débogage volontaire, limité dans le temps, permettant d’afficher des informations techniques supplémentaires et d’exporter un diagnostic lisible ;
- exporter une configuration et charger un fichier de configuration sur un nouveau PC pour faciliter une migration ou une nouvelle installation ;
- réinitialiser la configuration locale et reprendre le parcours de jumelage ;
- préparer les actions de maintenance : vérifier une mise à jour, afficher la version et consulter les changements importants.

### Configuration sur un nouveau PC

Le chargement d’une configuration devra distinguer les préférences métier, les noms visibles et les paramètres de diagnostic des secrets cryptographiques. Une configuration importée ne devra pas copier silencieusement une clé privée ni accorder automatiquement un accès à un pair. Le jumelage ou la restauration d’une confiance devra demander une confirmation explicite et produire un événement dans les logs.

### OCR appliqué au flux vidéo

Étudier une fonction d’optical character recognition sur le flux reçu : l’utilisateur pourrait demander l’analyse d’une image, d’une zone ou de captures temporaires prélevées dans la vidéo afin d’extraire du texte, le copier ou le rechercher. L’implémentation devra privilégier le traitement en mémoire ou des fichiers temporaires supprimés rapidement, ne pas enregistrer la vidéo en continu par défaut, demander le consentement lorsque le contenu est analysé et documenter les limites de précision, de performance et de confidentialité.

### Ordre de priorité proposé

1. mode débogage et diagnostic exportable ;
2. export/import de configuration sécurisé pour un nouveau PC ;
3. OCR à la demande sur une image ou une zone ;
4. OCR périodique ou recherche dans une séquence, uniquement après mesures de coût et validation de la protection des données.

## Règle de pilotage

Chaque fonctionnalité importante possède une branche, des tests, une documentation et un commit. Toute décision de protocole ou de sécurité est inscrite dans le registre des décisions et dans le document technique correspondant.
