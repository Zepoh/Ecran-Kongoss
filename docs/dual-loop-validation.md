# Environnement de validation à deux boucles

## Objectif

Écran-Kongoss utilise maintenant deux boucles séparées :

1. **Boucle automatique locale** : rapide, répétable et indépendante des utilisateurs. Elle lance deux agents isolés sur la même machine, avec deux profils, deux identités, deux ports HTTP et deux ports UDP, sur l’adresse loopback portable `127.0.0.1`. Elle vérifie la découverte dirigée, les métadonnées de protocole, l’autorisation, la signalisation, le refus d’un pair révoqué, l’indisponibilité d’un agent et la reprise après redémarrage.
2. **Boucle de validation externe** : lente et non simulable. Elle exige le partage vidéo réel entre PC A et PC B, l’installation/pare-feu/désinstallation, une vidéo réelle et cinq retours anonymisés.

La première boucle ne prétend pas prouver le fonctionnement WebRTC dans un vrai réseau. La seconde ne peut pas être remplie par des tests générés par l’IA.

## Commandes

```powershell
npm run local-loop-test
npm run external-gate-test
```

Sur un Windows normal, ces commandes ne demandent pas de droits administrateur. Si un environnement d’exécution restreint renvoie `EACCES` sur une connexion `127.0.0.1`, le test doit être relancé hors de cette sandbox ; cette erreur ne doit jamais être comptée comme une réussite.

Le contrôle externe réel est volontairement bloquant tant que le manifeste n’existe pas :

```powershell
Copy-Item validation/external-validation.example.json validation/external-validation.json
# compléter le manifeste uniquement avec des preuves réelles et anonymisées
npm run external-validation-gate
```

Ne jamais mettre dans le manifeste une adresse IP complète, un SSID, un nom de machine ou un log non anonymisé. Les cinq retours peuvent être référencés par des identifiants anonymes et des liens d’issues.

## Règles de la boucle automatique

- les tests et le vérificateur restent versionnés et ne sont pas modifiés par le processus qui propose une correction ;
- chaque agent possède un profil et une identité temporaires distincts ;
- les scénarios d’échec sont obligatoires, pas seulement les parcours heureux ;
- le test produit une preuve de signalisation, jamais une fausse preuve de première image ;
- une exécution réussie autorise une itération de développement, pas à elle seule une Release utilisateur.

## Règles de publication

Le manifeste externe est le dernier verrou avant une publication déclarée validée. S’il est absent ou incomplet, l’installeur peut être construit localement pour diagnostiquer le produit, mais il ne doit pas être envoyé comme version validée.
