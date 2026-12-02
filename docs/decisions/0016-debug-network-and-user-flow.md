# Décision 0016 — Diagnostic réseau et parcours utilisateur

## Statut

Implémentée pour le diagnostic du PoC ; cartographie sur plusieurs topologies et user flow complet encore à valider.

## Décision

Le mode de débogage local affiche une cartographie réseau minimale : interface sélectionnée, interfaces candidates, adresse annoncée, ports TCP/UDP, pairs découverts et configuration WebRTC. Les événements plein écran et les états de collecte ICE/WebRTC sont enregistrés dans les logs locaux pendant 24 heures.

Le diagnostic distingue la connectivité TCP de l’agent, la découverte UDP et le transport média WebRTC. Un test TCP réussi ne sera pas présenté comme la preuve qu’un flux vidéo peut passer.

Le parcours produit devra être décrit comme un user flow testable, de l’ouverture à l’arrêt. Le multibureau Windows est une expérience cible séparée : il sera prototypé après la stabilisation du partage et ne bloque pas le PoC.

## Contraintes

Le mode de débogage ne capture ni n’exporte le contenu vidéo, les secrets ou les candidats réseau complets. La cartographie reste locale et l’export des logs est volontaire.
