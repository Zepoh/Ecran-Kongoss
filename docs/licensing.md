# Proposition de licence open source

## Recommandation : Apache License 2.0

Pour Écran-Kongoss, je recommande **Apache License 2.0** (`Apache-2.0`). Elle facilite la distribution, l’utilisation commerciale et la création de versions modifiées, tout en imposant de conserver les avis de copyright, de licence et d’attribution lors de la redistribution. Elle fournit également une licence de brevets explicite aux bénéficiaires de contributions, ce qui est adapté à un projet logiciel destiné à évoluer.

La licence ne force pas les distributeurs à publier leurs modifications sous la même licence. Si l’objectif devient d’imposer le partage du code modifié, il faudra plutôt étudier une licence copyleft comme GPLv3, avec des contraintes de distribution plus fortes.

## Conservation des auteurs et contributeurs

Pour que les auteurs et contributeurs restent identifiables :

1. ajouter le texte officiel Apache-2.0 dans un fichier `LICENSE` à la racine ;
2. ajouter un fichier `NOTICE` indiquant le projet, les auteurs initiaux et les avis d’attribution à conserver ;
3. conserver les en-têtes de copyright et d’attribution dans les fichiers concernés ;
4. maintenir `CONTRIBUTORS.md` pour les personnes ayant contribué au projet ;
5. inclure `LICENSE`, `NOTICE` et les avis des dépendances dans les releases et les installateurs ;
6. ajouter une page « Crédits et licences » dans l’application ou la documentation.

Apache-2.0 protège la conservation des avis, mais ne garantit pas à elle seule l’affichage des noms dans l’interface. Le fichier `NOTICE` et la page de crédits permettent d’obtenir cette visibilité de façon explicite.

## Point à valider avant adoption

Le projet ne doit pas ajouter `LICENSE` ou déclarer une licence publique avant que le titulaire des droits confirme le nom légal ou l’organisation à inscrire dans les notices et vérifie les licences des dépendances embarquées. La recommandation est donc préparée, mais son adoption juridique reste une décision à confirmer.

Références officielles : [texte Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0.html) et [guide officiel d’application](https://www.apache.org/legal/apply-license).
