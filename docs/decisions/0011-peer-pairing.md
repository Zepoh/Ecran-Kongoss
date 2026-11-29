# Décision 0011 — Jumelage explicite des pairs

## Statut

Implémentée dans le socle ; validation sur deux PC réels encore requise.

## Décision

Un participant découvert n’est pas automatiquement autorisé à échanger une session. L’utilisateur doit l’autoriser localement depuis l’interface. L’autorisation conserve l’identifiant et la clé publique du pair dans le profil utilisateur ; un changement de clé invalide l’autorisation et une révocation est possible. Les offres, réponses, candidats et arrêts de session sont relayés uniquement pour un pair autorisé.

## Conséquences

Le parcours de test Windows–Windows doit autoriser le pair sur les deux PC avant de partager. L’empreinte courte de la clé publique est affichée pour faciliter une vérification manuelle. La découverte UDP reste une information de présence ; elle ne suffit plus à ouvrir une session.

Cette tranche ne constitue pas encore un mécanisme de confiance à distance ni une rotation automatique de clés. Ces points doivent être expérimentés et documentés avant une alpha distribuable.
