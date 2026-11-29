# Décision 0008 — Socle de sécurité LAN et sélection réseau

## Statut

Validée et implémentée pour le PoC Windows–Windows.

## Décisions

- L’agent sélectionne automatiquement en priorité une interface Wi-Fi ou Ethernet active et ignore les adaptateurs VPN, virtuels, Bluetooth, déconnectés et les adresses IPv4 automatiques `169.254.x.x`.
- `EK_HOST` reste un override réservé au développement et aux tests ; il n’est plus nécessaire dans un parcours utilisateur normal.
- Chaque installation conserve une identité cryptographique Ed25519 persistante dans son répertoire de configuration.
- Les messages de signalisation relayés entre agents portent une signature vérifiable et l’identité publique correspondante.
- Les API d’interface, de profil, de logs, de signaux et de diagnostic restent accessibles uniquement depuis la machine locale. Les endpoints réseau sont limités à l’information minimale et au relais de signalisation signé.

## Motivation

Les essais ont montré que Radmin VPN, OpenVPN, Hyper-V, WSL et les changements de réseau pouvaient provoquer l’annonce d’une mauvaise adresse. Ils ont aussi montré qu’un agent LAN ne devait pas exposer les fonctions locales de profil, de logs et d’administration à tous les hôtes du réseau.

## Limites restantes

La découverte UDP reste un mécanisme de découverte, pas une preuve de confiance. Le jumelage explicite, la révocation des pairs, l’authentification complète des sessions et la protection de l’installateur restent à réaliser avant une alpha distribuable. Cette décision ne prétend pas fournir un chiffrement TLS de l’API LAN.
