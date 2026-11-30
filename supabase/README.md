# Supabase — sources versionnées

## Fonctions Edge

Les six fonctions actuellement déployées sont sauvegardées dans ce dépôt et synchronisées avec Supabase :

- `functions/voice-assistant/` : version 38. Les consultations de ménage croisent les événements Agenda et les départs de réservation. Tests locaux : `node --experimental-strip-types supabase/functions/voice-assistant/index.test.mjs` (Node ≥ 22).
- `functions/sync-calendars/` : version 7, import horaire des calendriers iCal Airbnb / Booking.com.
- `functions/resolve-site-images/` : version 11. Les migrations de photos en aperçu sont réservées aux comptes approuvés.
- `functions/public-booking-requests/` : version 5.
- `functions/issue-guest-review/` : version 4. La création de liens d'avis exige un compte approuvé.
- `functions/submit-guest-review/` : version 2.

Ne redéployer une fonction que si sa source, ses secrets et son option `verify_jwt` ont été contrôlés.

## Migrations

- Les migrations SQL présentes ici sont les migrations versionnées dans GitHub.
- Le projet Supabase contient 47 migrations appliquées au 30 novembre 2026 ; 10 sources SQL sont présentes dans ce dépôt. Les 37 migrations historiques manquantes sont listées dans [MIGRATION_HISTORY.md](MIGRATION_HISTORY.md).
- Les noms et numéros des 10 fichiers présents ont été alignés sur les versions réellement enregistrées dans Supabase afin d'éviter de rejouer des migrations déjà appliquées.
- Ne jamais rejouer les migrations historiques sur la base de production. Une restauration complète doit être construite à partir d'un instantané de schéma vérifié, puis testée sur un projet séparé avant toute utilisation.

## Types de base

`database.types.ts` est généré depuis le schéma Supabase et doit être régénéré après toute modification de table ou de vue.

## Sécurité des fonctions privilégiées

Les implémentations `SECURITY DEFINER` des RPC administratives et propriétaires sont conservées dans le schéma non exposé `private`. Les RPC publiques historiques sont des wrappers `SECURITY INVOKER` afin de préserver les appels existants. Les liens propriétaires sont gérés par chaque compte approuvé uniquement pour ses propres logements. Le portail propriétaire public reste accessible par jeton aléatoire, haché, expirant et limité en fréquence ; il est bloqué si le compte est suspendu.

## Règles de maintenance

- Préserver l'application existante et modifier les fichiers de manière ciblée.
- Garder le projet compatible avec le forfait Supabase Free.
- Chaque modification SQL doit avoir une migration versionnée et être vérifiée après application.
- Chaque Edge Function doit avoir sa source synchronisée entre GitHub et Supabase.
