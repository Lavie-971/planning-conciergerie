# Supabase — sources versionnées

## Fonctions Edge

Les six fonctions actuellement déployées sont sauvegardées dans ce dépôt et synchronisées avec Supabase :

- `functions/voice-assistant/` : version 41. Les consultations de ménage croisent les événements Agenda et les départs de réservation. Tests locaux : `node --experimental-strip-types supabase/functions/voice-assistant/index.test.mjs` (Node ≥ 22).
- `functions/sync-calendars/` : version 11, import horaire en lecture seule des calendriers iCal Airbnb / Booking.com. Crée uniquement les réservations absentes ; ne modifie et ne supprime jamais une réservation existante, même si elle disparaît du flux. Les modifications manuelles dans Planning restent prioritaires.
- `functions/resolve-site-images/` : version 15. Les migrations de photos en aperçu et la résolution publique sont réservées aux comptes approuvés.
- `functions/public-booking-requests/` : version 8.
- `functions/issue-guest-review/` : version 7. La création de liens d'avis exige un compte approuvé.
- `functions/submit-guest-review/` : version 5.

Les réglages JWT des six fonctions sont enregistrés dans [config.toml](config.toml). Ne redéployer une fonction que si sa source, ses secrets et son option `verify_jwt` ont été contrôlés.

## Migrations

- Les **53 migrations SQL appliquées** sont maintenant présentes dans ce dépôt.
- Elles ont été récupérées depuis les tableaux `statements` de `supabase_migrations.schema_migrations`, puis enregistrées sous leurs versions et noms exacts.
- Les migrations historiques ont été versionnées dans GitHub sans être rejouées sur la base de production.
- Le détail figure dans [MIGRATION_HISTORY.md](MIGRATION_HISTORY.md).

## Abonnements SaaS

Les tables de plans, abonnements, événements d’usage, alertes et contrôles de santé sont en place avec RLS. Les administrateurs peuvent consulter les abonnements et usages ; chaque client ne lit que ses propres données. Elles sont encore vides et aucun paiement automatique n’est activé : les tarifs, limites de logements/sites et le mode de paiement doivent être validés avant d’activer la souscription commerciale.

## Types de base

`database.types.ts` est généré depuis le schéma Supabase et doit être régénéré après toute modification de table ou de vue.

## Sécurité des fonctions privilégiées

Les implémentations `SECURITY DEFINER` des RPC administratives et propriétaires sont conservées dans le schéma non exposé `private`. Les RPC publiques historiques sont des wrappers `SECURITY INVOKER` afin de préserver les appels existants. Les liens propriétaires sont gérés par chaque compte approuvé uniquement pour ses propres logements. Le portail propriétaire public reste accessible par jeton aléatoire, haché, expirant et limité en fréquence ; il est bloqué si le compte est suspendu.

Les sites, annonces, photos signées, disponibilités publiques et avis associés sont également masqués lorsque le compte gestionnaire est suspendu. La réactivation du compte restaure leur visibilité sans modifier les contenus.

## Sauvegardes chiffrées

Le workflow [Encrypted Supabase backup](../.github/workflows/supabase-encrypted-backup.yml) sauvegarde PostgreSQL et tous les objets Storage, chiffre l'archive en AES-256 et conserve l'artefact pendant 14 jours. Il est planifié chaque dimanche et peut être lancé manuellement depuis GitHub Actions.

Le secret GitHub `SUPABASE_DB_URL` doit contenir l'URI PostgreSQL actuelle du projet. Pour GitHub Actions sur l'offre Free, utiliser la **Session pooler** Supabase (hôte fourni par le tableau de bord, port `5432`) et le nom d'utilisateur `postgres.pezxvjollptmwmadykfk`. Le script `scripts/prepare-supabase-db-url.py` normalise ce nom d'utilisateur, force SSL et encode les caractères réservés du mot de passe sans afficher l'URI.

Le workflow [Supabase backup connection check](../.github/workflows/supabase-backup-connection-check.yml) teste la connexion réelle sans modifier la base. Si PostgreSQL refuse l'authentification après normalisation, mettre à jour le secret `SUPABASE_DB_URL` avec le mot de passe actuel de la base depuis Supabase → Connect → Session pooler. Ne pas publier le mot de passe dans le dépôt, les logs ou la conversation. Ne réinitialiser le mot de passe de la base que si le mot de passe actuel est perdu, car cette action invalide les connexions utilisant l'ancien mot de passe.

## Règles de maintenance

- Préserver l'application existante et modifier les fichiers de manière ciblée.
- Garder le projet compatible avec le forfait Supabase Free.
- Chaque modification SQL doit avoir une migration versionnée et être vérifiée après application.
- Chaque Edge Function doit avoir sa source synchronisée entre GitHub et Supabase.
