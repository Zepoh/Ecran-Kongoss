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

Le chiffrement natif du média WebRTC doit être conservé, mais il ne remplace pas l’authentification de la signalisation et des pairs.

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

## Critères de sortie

Le volet sécurité ne sera pas déclaré terminé tant qu’un pair non autorisé peut consulter un écran, que les API locales sensibles sont accessibles depuis le LAN, qu’une ancienne session peut être reprise ou qu’une mise à jour ne peut pas être vérifiée.

Le mécanisme exact de jumelage, le stockage des clés et la signature des paquets restent à expérimenter et ne doivent pas être présentés comme validés avant leurs tests.

Le jumelage explicite est maintenant implémenté dans le socle : l’utilisateur autorise un participant découvert, l’autorisation conserve sa clé publique et une révocation locale est possible. Les messages de signalisation portent aussi un horodatage vérifié et expirent après 30 secondes. Les essais sur deux PC et la stratégie de renouvellement des clés restent requis.
