# ADR-0021 — Parcours de partage vidéo et reprise WebRTC

- **Statut :** Adoptée
- **Date :** 2026-12-08
- **Périmètre :** parcours PC émetteur → PC spectateur, autorisation, première image et pare-feu Windows

## Contexte

Le parcours précédent demandait au spectateur de cliquer sur « Regarder », puis de confirmer une seconde fois l’offre WebRTC. Cette seconde confirmation mélangeait une demande de consultation avec une offre technique et pouvait rester cachée sous la zone visible. Les journaux ont aussi montré des sessions où la signalisation HTTP aboutissait, mais où le transport média UDP WebRTC ne produisait aucune première image.

## Décision

Le parcours normal est :

1. le PC B démarre « Diffuser mon écran » ;
2. le PC A clique sur « Regarder » ;
3. le PC B accepte la demande.

Après cette autorisation, une offre portant le même `sessionId`, le même pair, le rôle `cast-viewer` et une validité courte est acceptée automatiquement sur le PC A. Une offre spontanée, ancienne, rejouée ou ne correspondant pas à une demande locale reste manuelle ou est rejetée.

Si aucune première image n’est confirmée, le PC A ferme l’essai incomplet et demande une seule nouvelle tentative liée à la même demande approuvée. Le PC B ne réaffiche pas une demande d’autorisation pour cette reprise. Le nombre d’essais est borné à deux ; un second échec affiche un diagnostic guidé.

L’installeur crée en plus une règle entrante UDP limitée à l’exécutable Écran-Kongoss et au profil Windows privé. Elle autorise les ports média temporaires choisis par WebRTC, sans adresse IP codée en dur et sans ouverture du profil public. Les règles sont supprimées à la désinstallation.

## Sécurité

- L’auto-acceptation dépend d’un clic réel sur « Regarder », de l’identité cryptographique du pair autorisé, du `sessionId`, du rôle et de la fraîcheur du signal.
- La demande de reprise exige la session déjà autorisée, le même pair, l’essai numéro deux et une seule utilisation.
- Les signaux expirés, rejoués ou provenant d’un autre pair restent bloqués par la validation existante et sont journalisés.
- La règle pare-feu est privée et application-scoped ; elle n’est pas une autorisation de partage à elle seule.

## Conséquences et limites

Le parcours courant passe de quatre actions à trois et conserve une décision humaine sur le PC qui diffuse. La reprise réduit les échecs transitoires, mais ne transforme pas une réussite de signalisation ou de TCP en preuve de transport vidéo. La réussite Windows–Windows doit encore être confirmée avec une installation 0.7.0 sur les deux PC, puis comparée aux versions compatibles supportées.
