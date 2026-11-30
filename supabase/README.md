# Supabase — sources versionnées

## Fonctions Edge

Les six fonctions actuellement déployées sont maintenant sauvegardées dans ce dépôt :

- `functions/voice-assistant/` : version 38. Les consultations de ménage croisent les événements Agenda et les départs de réservation. Tests locaux : `node --experimental-strip-types supabase/functions/voice-assistant/index.test.mjs` (Node ≥ 22).
- `functions/sync-calendars/` : version 7, import horaire des calendriers iCal Airbnb / Booking.com.
- `functions/resolve-site-images/` : version 10, sources resynchronisées avec Supabase.
- `functions/public-booking-requests/` : version 5.
- `functions/issue-guest-review/` : version 3.
- `functions/submit-guest-review/` : version 2.

Ne redéployer une fonction que si sa source, ses secrets et son option `verify_jwt` ont été contrôlés.

## Migrations

- Les migrations SQL présentes ici sont les migrations versionnées dans GitHub.
- Le projet Supabase contient 46 migrations appliquées au 30 novembre 2026 ; seules 9 migrations sont actuellement présentes dans ce dépôt. Les 37 migrations historiques manquantes doivent être reconstituées à partir de l'état réel du schéma et des journaux disponibles.
- Ne jamais rejouer les migrations historiques sur la base de production. Une restauration complète doit être construite à partir d'un instantané de schéma vérifié, puis testée sur un projet séparé avant toute utilisation.

## Sécurité des fonctions privilégiées

Les implémentations `SECURITY DEFINER` des RPC administratives et propriétaires sont conservées dans le schéma non exposé `private`. Les RPC publiques historiques sont des wrappers `SECURITY INVOKER` afin de préserver les appels existants. Les liens propriétaires sont gérés par chaque compte approuvé uniquement pour ses propres logements. Le portail propriétaire public reste accessible par jeton aléatoire, haché, expirant et limité en fréquence.

## Règles de maintenance

- Préserver l'application existante et modifier les fichiers de manière ciblée.
- Garder le projet compatible avec le forfait Supabase Free.
- Chaque modification SQL doit avoir une migration versionnée et être vérifiée après application.
- Chaque Edge Function doit avoir sa source synchronisée entre GitHub et Supabase.
