# Revue visuelle et réouverture — 0.5.2

Référence : https://www.figma.com/design/ZK227NiruCsdlTemfuBzq0/Ecran-Kongoss?node-id=17-2

## Corrections

- Polices Manrope 700 et Inter 400/600 embarquées avec leurs licences OFL ; icônes SVG exactes téléchargées depuis les contextes Figma. Aucun chargement distant à l’exécution.
- En-tête de 80 px, contenu configuration/découverte de 1120 px, partage de 1184 px, tailles typographiques et espacements repris des contextes détaillés.
- Numéros d’étapes centrés, étape active verte, diagnostic séquentiel avec seul premier point non résolu déployé, détails repliables et journaux visibles dans leur carte.
- État vide de découverte, lignes de participants, lancement de diffusion, aperçu/paramètres/spectateurs et lecteur distant distincts.
- Les autorisations et empreintes restent accessibles via « Gérer l’accès ». Le logo permet de revenir à la configuration lorsque le stepper n’est pas affiché.
- La vidéo, les adresses, les noms, le SSID et les paramètres restent issus du fonctionnement réel. Le contenu de présentation fictif dessiné dans Figma n’est pas utilisé comme image de flux.
- Le débit non mesuré affiche « Non communiqué ». Le titre de diffusion est éditable et annoncé via l’API existante ; cela ne change pas l’identité cryptographique ni l’autorisation.

## Vérification

Le nouveau test Electron charge HTML, CSS, polices, SVG et fonctions d’affichage de production avec des données isolées. Il vérifie six états sur six largeurs, le débordement, les boutons, les dimensions natives des images, les polices, la largeur du lecteur et le retour aux diffusions après arrêt. Les captures 1440 et 390 sont produites dans `work/ui-review-0.5.2/`. Les vues desktop ont été inspectées contre les captures Figma.

`test/desktop-lifecycle.js` exécute le vrai module main avec des doubles déterministes : fenêtre détruite, ready-to-show tardif, demandes concurrentes, réouverture pendant arrêt et arrêt bloqué. `test/desktop-smoke.cjs` démarre le vrai Electron, focalise la fenêtre par second-instance et la ferme ; trois lancements/fermetures successifs ont terminé avec code zéro.

Les données de test ne prouvent pas une découverte ou une réception inter-PC. L’installation effective sur le PC A, la capture native et les essais Windows–Windows restent à valider avec l’utilisateur.
