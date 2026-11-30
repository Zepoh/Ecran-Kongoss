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

## Phase 4 — Expérience métier

- rendre les rôles émetteur et récepteur évidents ;
- indiquer qui partage quoi et vers qui ;
- afficher source, état, qualité et erreurs ;
- conserver le diagnostic de connectivité et le plein écran simple ;
- limiter les choix utilisateur aux réglages compréhensibles.

## Phase 5 — Interopérabilité

Valider dans cet ordre : Windows–Windows, Linux–Windows, Windows–Linux, puis Linux–Linux. Pour chaque combinaison, tester découverte, autorisation, écran, fenêtre, première image, arrêt natif, redémarrage et logs.

## Phase 6 — Mesures réelles

Mesurer le délai de première image, le RTT, les pertes, le débit, le CPU, la mémoire et la stabilité sur cinq à quinze minutes. Les choix entre flux direct, relais, Electron et Tauri dépendront de ces mesures.

## Phase 7 — Alpha contrôlée

Livrer un installateur, un guide utilisateur, un guide de diagnostic, une matrice de compatibilité, une procédure de collecte volontaire des logs et une version Git identifiable. Aucun ajout d’audio, de Relay Mode ou d’AD Mode ne doit bloquer cette étape.

## Règle de pilotage

Chaque fonctionnalité importante possède une branche, des tests, une documentation et un commit. Toute décision de protocole ou de sécurité est inscrite dans le registre des décisions et dans le document technique correspondant.
