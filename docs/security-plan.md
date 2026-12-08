# Plan de sécurité Écran-Kongoss

## Statut

Cadre de travail validé pour le passage du PoC à une version distribuable. Ce document ne constitue pas une certification et ne prétend pas que tous les contrôles sont déjà implémentés.

## Objectifs

Écran-Kongoss doit préserver la confidentialité des écrans, l’intégrité des sessions, le consentement explicite et la possibilité d’arrêter immédiatement un partage.

Le PoC actuel démontre le partage volontaire et l’acceptation côté récepteur. Il reste toutefois à durcir l’identité des pairs, l’exposition des API et l’installation.

## Menaces prioritaires

- faux participant annoncé sur le LAN ;
- signalisation falsifiée ou réponse tardive d’une ancienne session ;
- page web appelant l’agent local ;
- accès LAN aux logs, au profil ou aux routes d’administration ;
- carte réseau obsolète ou adresse incorrecte ;
- installateur ou mise à jour non authentifiée ;
- downgrade vers une version ou un protocole vulnérable ;
- capacité réseau falsifiée ou message d’une version inconnue ;
- logs contenant des informations sensibles.

## Contrôles obligatoires avant une alpha

1. Séparer l’API d’interface locale des endpoints strictement nécessaires entre agents.
2. Restreindre les origines, méthodes, routes et tailles de requêtes acceptées.
3. Ne pas considérer une annonce UDP comme une preuve d’identité.
4. Ajouter un jumelage ou une confirmation de pair, avec révocation possible.
5. Associer chaque session à un identifiant aléatoire, une durée de validité et un pair autorisé.
6. Conserver le consentement de l’émetteur et du récepteur ; ne jamais capturer sans action explicite.
7. Conserver les logs localement pendant 24 heures, sans contenu vidéo, secret ni jeton complet.
8. Limiter les règles pare-feu au profil privé et aux ports nécessaires.
9. Signer l’installateur et vérifier l’authenticité des mises à jour.
10. Négocier une version de protocole et des capacités ; ne jamais utiliser le seul numéro de version applicative comme preuve de compatibilité.
11. Refuser les versions de protocole sous le minimum de sécurité et empêcher les downgrades non autorisés.
12. Pour toute mise à jour LAN, vérifier signature, hash, source autorisée, consentement utilisateur et intégrité du fichier avant installation ; ne jamais exécuter automatiquement un binaire reçu.

Le chiffrement natif du média WebRTC doit être conservé, mais il ne remplace pas l’authentification de la signalisation et des pairs.

## Dépendances et chaîne de distribution

La dépendance de production est contrôlée séparément de l’outillage de packaging :

- `npm audit --omit=dev --audit-level=moderate` doit rester à zéro vulnérabilité ;
- le lockfile force `glob` en version `15.0.2`, `minimatch` en version `11.0.11` et `tar` en version `8.1.5`, ce qui supprime les alertes de la chaîne de build ;
- `npm audit --omit=dev --audit-level=moderate` et `npm audit --audit-level=high` sont exécutés par le workflow de release et passent actuellement à zéro vulnérabilité ;
- ces overrides dépassent les plages déclarées par certains outils Electron : ils sont donc réévalués à chaque mise à jour de `electron-builder`, avec `npm test` et un packaging NSIS obligatoires ;
- ces dépendances de build ne sont pas embarquées dans l’application distribuée, mais leur intégrité reste suivie pour protéger la chaîne de distribution.

Le 8 décembre 2026, le message de push GitHub indiquait encore trois alertes modérées Dependabot, alors que l’audit npm du checkout courant retournait zéro vulnérabilité. Le détail Dependabot n’est pas accessible via la connexion GitHub utilisée ici ; ces alertes restent donc ouvertes jusqu’à une nouvelle analyse GitHub confirmant leur disparition.

Une alerte de dépendance ne doit pas être masquée pour rendre le tableau vert : elle doit être classée par périmètre, corrigée lorsque la correction est compatible, ou documentée avec une décision de risque.

## Tests de sécurité

- appels LAN non autorisés vers le profil, les logs et l’administration ;
- annonces UDP avec identité dupliquée ou adresse obsolète ;
- offres, réponses, candidats et arrêts avec session inconnue ;
- appels depuis une origine web non autorisée ;
- requêtes trop grandes, routes inconnues et méthodes inattendues ;
- redémarrage pendant une session et expiration d’une session ;
- contrôle des règles pare-feu créées par l’installateur ;
- contrôle de l’absence de contenu vidéo et de secrets dans les logs ;
- vérification que l’installateur ne crée que les règles TCP/UDP nécessaires sur le profil privé et les supprime à la désinstallation ;
- vérification de l’authenticité des paquets et mises à jour.
- annonce falsifiée d’une version ou d’une capacité ;
- négociation entre versions compatibles, partiellement compatibles et incompatibles ;
- tentative de downgrade vers un protocole interdit ;
- paquet LAN modifié, non signé, expiré, révoqué ou servi par un pair non autorisé ;
- interruption pendant téléchargement, vérification et installation.

## Critères de sortie

Le volet sécurité ne sera pas déclaré terminé tant qu’un pair non autorisé peut consulter un écran, que les API locales sensibles sont accessibles depuis le LAN, qu’une ancienne session peut être reprise ou qu’une mise à jour ne peut pas être vérifiée.

Le mécanisme exact de renouvellement des clés de signature, de distribution des métadonnées de mise à jour et de reprise après échec reste à expérimenter. Il ne doit pas être présenté comme validé avant ses tests.

Le jumelage explicite est maintenant implémenté dans le socle : l’utilisateur autorise un participant découvert, l’autorisation conserve sa clé publique et une révocation locale est possible. Les messages de signalisation portent aussi un horodatage vérifié et expirent après 30 secondes. Les essais sur deux PC et la stratégie de renouvellement des clés restent requis.
