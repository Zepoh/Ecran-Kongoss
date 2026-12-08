# Décision 0010 — Règles pare-feu Windows minimales

## Statut

Implémentée dans l’installateur NSIS ; vérification d’installation Windows encore requise.

## Décision

L’installateur Windows crée deux règles entrantes identifiées par Écran-Kongoss : TCP `47890` pour l’agent HTTP/WebRTC de signalisation et UDP `47891` pour la découverte LAN. Les deux règles sont limitées au profil réseau privé, au programme installé et aux ports nécessaires. Elles sont supprimées à la désinstallation.

## Conséquences

Le parcours utilisateur n’exige plus la création manuelle des règles sur une installation Windows standard. Une installation qui ne peut pas créer ces règles est interrompue afin de ne pas laisser croire que le réseau est prêt alors que le contrôle de sécurité a échoué.

Cette décision ne rend pas le produit compatible avec un profil réseau public, ne remplace pas le jumelage des pairs et ne constitue pas une preuve de sécurité complète. L’installation, la mise à jour et la désinstallation doivent encore être vérifiées sur Windows avec le pare-feu actif.
