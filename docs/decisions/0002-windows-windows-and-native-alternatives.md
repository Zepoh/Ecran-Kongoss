# Décision 0002 — Premier test Windows–Windows et alternative desktop native

## Statut

- Windows–Windows : décision validée pour le premier parcours physique.
- Linux : cible d’interopérabilité conservée pour une phase suivante.
- Application 100 % native : proposition à expérimenter, non implémentée et non benchmarkée.
- Socle actuel navigateur local + agent Node.js : orientation retenue pour accélérer la preuve de concept.

## Contexte

La preuve de concept doit rester petite et fonctionner sur le LAN. Disposer immédiatement d’un PC Windows et d’un PC Linux est incertain. Le premier test doit donc réduire le nombre de variables tout en conservant l’objectif d’interopérabilité à moyen terme.

## Décision

Le parcours initial utilise deux PC Windows. Chaque PC lance son agent local et ouvre l’interface sur `http://localhost:47890`. La découverte et le partage sont testés sur le réseau local commun. Linux sera ajouté ensuite dans la matrice d’interopérabilité.

## Analyse de l’option 100 % native

Une variante réellement native est possible avec C++/Qt pour l’interface et les API natives de capture Windows, puis une couche média commune comme WebRTC ou GStreamer. Elle pourrait réduire la mémoire de la coque d’interface et donner un contrôle plus direct sur les permissions, la capture et l’intégration système.

Elle augmente cependant fortement le coût initial : toolchain C++ multiplateforme, packaging, capture spécifique à Windows puis Linux, intégration vidéo, diagnostics et maintenance. Une application C#/.NET serait pertinente pour Windows, mais ne respecte pas à elle seule l’objectif multiplateforme. Electron et Tauri seraient des emballages hybrides, pas une solution 100 % native.

Le navigateur n’est donc pas déclaré plus ou moins performant avant mesure. Sa consommation de base existe, mais le coût principal attendu doit être mesuré sur la capture, l’encodage, le décodage et le transport vidéo.

## Critères pour reconsidérer le choix

- échec du parcours Windows–Windows ou impossibilité de maîtriser les permissions ;
- CPU, mémoire, délai d’affichage ou stabilité incompatibles avec les objectifs ;
- besoin confirmé d’une intégration système ou d’un packaging desktop que le navigateur local ne fournit pas ;
- résultats comparatifs d’un prototype C++/Qt réellement exécuté et documenté.

Cette décision ne constitue pas un benchmark. Les mesures devront être consignées dans le plan de test avant toute migration.
