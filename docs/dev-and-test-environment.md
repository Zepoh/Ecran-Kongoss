# Environnement logiciel et matériel

## Développement minimal

- Windows 10/11 pour le premier contexte de référence ;
- Node.js 20 ou plus récent ;
- Git ;
- éditeur de code ;
- navigateur récent avec WebRTC et `getDisplayMedia` : Chrome, Edge ou Firefox ;
- PowerShell pour lancer les scripts du PoC.

Le prototype actuel n’a pas de dépendance npm externe obligatoire. `npm install` n’est donc pas nécessaire pour ce premier socle.

## Test initial retenu

Pour réduire le coût matériel du premier parcours, la validation commence par deux PC Windows. Linux reste une cible d’interopérabilité de la phase suivante, pas une exigence bloquante du premier test.

- deux PC Windows 10/11 ;
- 4 Go de RAM minimum par PC, 8 Go recommandés pour travailler confortablement ;
- CPU compatible avec l’encodage vidéo matériel si disponible ;
- réseau local commun, Wi-Fi ou Ethernet, sans isolation des clients ;
- pare-feu autorisant le trafic privé du prototype ;
- deux écrans ne sont pas obligatoires, mais facilitent le test de partage d’une fenêtre.

Chaque PC doit lancer son propre agent et ouvrir l’interface depuis `http://localhost:47890`. Il ne faut pas ouvrir l’interface distante par adresse IP pour le premier test : le contexte `localhost` est important pour les permissions de capture du navigateur. L’agent échange ensuite les messages nécessaires sur le LAN.

## Ce qu’il faut mesurer

- découverte et disparition d’un participant ;
- réussite de la capture d’écran et de fenêtre ;
- délai jusqu’à la première image ;
- CPU, mémoire et débit sur l’émetteur et le spectateur ;
- stabilité pendant cinq minutes ;
- comportement avec texte, code, présentation et animation ;
- impact des pare-feu Windows et Linux.

Ces valeurs doivent venir de tests exécutés, pas d’estimations de conception.

## Boucles de validation automatisée

Le dépôt contient une boucle locale indépendante dans `npm run local-loop-test`. Elle lance deux processus d’agent avec deux profils, deux identités, deux ports HTTP et deux ports UDP sur l’adresse loopback portable `127.0.0.1`. Elle vérifie la découverte dirigée, les métadonnées de protocole, l’autorisation, la signalisation, la révocation, l’indisponibilité et la reprise après redémarrage.

Cette boucle ne valide pas une piste WebRTC réelle ni les conditions radio/pare-feu de deux PC. La validation externe est contrôlée par `npm run external-validation-gate`, qui exige un manifeste rempli avec des preuves réelles. Voir [dual-loop-validation.md](dual-loop-validation.md).

Sur Windows, le test local ne nécessite pas de droits administrateur. Une erreur `EACCES` sur `127.0.0.1` peut signaler une sandbox qui interdit les connexions entre processus enfants ; dans ce cas, relancer la commande dans un PowerShell Windows normal et conserver l’échec de la sandbox comme non-validant.

## Évolution possible

Si l’expérience navigateur locale devient trop lourde ou trop contraignante, comparer une application desktop native C++/Qt avec le socle actuel. Electron et Tauri sont des options d’emballage hybrides, pas des applications 100 % natives. Ce choix ne doit intervenir qu’après les mesures du PoC : il ajouterait une couche de distribution, de permissions et de maintenance.
