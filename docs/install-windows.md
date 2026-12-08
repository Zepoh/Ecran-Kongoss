# Installer Écran-Kongoss sous Windows

## Utilisateur final

1. Ouvrir la page [GitHub Releases](https://github.com/Zepoh/Ecran-Kongoss/releases).
2. Télécharger l’installeur correspondant à la version annoncée.
3. Vérifier le SHA-256 indiqué dans les notes de release avant de lancer le fichier.
4. Exécuter l’installeur et accepter les règles pare-feu limitées à Écran-Kongoss et au profil réseau privé. La règle UDP média couvre les ports temporaires WebRTC ; aucun profil public n’est ouvert.
5. Installer la même version sur le PC émetteur et le PC spectateur pour le premier essai.
6. Ouvrir Écran-Kongoss depuis le menu Démarrer.

Aucune compilation Node.js n’est nécessaire lorsqu’un installeur de release est disponible.

## Premier partage

Les deux PC doivent être sur le même réseau local. Vérifier la découverte et l’autorisation du pair, démarrer la diffusion sur le PC B, cliquer sur « Regarder » sur le PC A, puis accepter la demande sur le PC B. Le PC A accepte ensuite automatiquement l’offre correspondant à cette demande. La découverte ou un test TCP réussi ne garantit pas à lui seul la réception d’une première image WebRTC ; une seule nouvelle tentative automatique est prévue si la première image manque.

## Désinstallation

Dans Windows : **Paramètres → Applications → Applications installées → Écran-Kongoss → Désinstaller**.

La désinstallation doit retirer les règles pare-feu créées par l’installeur. Les profils et logs utilisateur peuvent rester dans les répertoires de données afin de préserver le diagnostic ; supprimer ces données séparément uniquement si l’utilisateur le demande.

## En cas de problème

- vérifier que la même version est installée sur les deux PC ;
- vérifier le statut de compatibilité affiché dans la découverte ;
- vérifier le profil réseau privé et les règles TCP `47890`, UDP découverte `47891` et UDP média WebRTC application-scoped ;
- copier volontairement les logs des deux PC, après retrait des informations sensibles ;
- joindre la version, le réseau utilisé et les étapes exactes au retour ou à l’issue.
