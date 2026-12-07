# Installer Écran-Kongoss sous Windows

## Utilisateur final

1. Ouvrir la page [GitHub Releases](https://github.com/Zepoh/Ecran-Kongoss/releases).
2. Télécharger l’installeur correspondant à la version annoncée.
3. Vérifier le SHA-256 indiqué dans les notes de release avant de lancer le fichier.
4. Exécuter l’installeur et accepter les règles pare-feu uniquement pour le profil réseau privé.
5. Installer la même version sur le PC émetteur et le PC spectateur pour le premier essai.
6. Ouvrir Écran-Kongoss depuis le menu Démarrer.

Aucune compilation Node.js n’est nécessaire lorsqu’un installeur de release est disponible.

## Premier partage

Les deux PC doivent être sur le même réseau local. Vérifier la découverte, autoriser explicitement le pair, démarrer la diffusion, demander le flux et accepter la demande. La découverte ou un test TCP réussi ne garantit pas à lui seul la réception d’une première image WebRTC.

## Désinstallation

Dans Windows : **Paramètres → Applications → Applications installées → Écran-Kongoss → Désinstaller**.

La désinstallation doit retirer les règles pare-feu créées par l’installeur. Les profils et logs utilisateur peuvent rester dans les répertoires de données afin de préserver le diagnostic ; supprimer ces données séparément uniquement si l’utilisateur le demande.

## En cas de problème

- vérifier que la même version est installée sur les deux PC ;
- vérifier le statut de compatibilité affiché dans la découverte ;
- vérifier le profil réseau privé et les règles TCP `47890` / UDP `47891` ;
- copier volontairement les logs des deux PC, après retrait des informations sensibles ;
- joindre la version, le réseau utilisé et les étapes exactes au retour ou à l’issue.
