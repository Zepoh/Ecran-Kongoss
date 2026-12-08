# Décision 0013 — Capture d’écran dans l’enveloppe Electron

## Statut

Implémentée dans l’enveloppe desktop ; validation interactive sur Windows encore requise.

## Décision

L’enveloppe Electron déclare explicitement les permissions de capture d’écran, installe un gestionnaire `getDisplayMedia` et présente une sélection native des fenêtres et écrans disponibles. La capture n’est accordée qu’à l’interface locale Écran-Kongoss et lorsqu’elle est déclenchée par une action utilisateur.

## Motif

Le navigateur intégré Electron ne fournit pas automatiquement le sélecteur de capture utilisé par Firefox. Sans ce gestionnaire, `navigator.mediaDevices.getDisplayMedia()` renvoie `Not supported` avant toute signalisation WebRTC.

La correction ne sélectionne pas silencieusement une source et ne capture pas l’audio. L’utilisateur choisit explicitement une fenêtre ou un écran, conformément au périmètre du PoC.
