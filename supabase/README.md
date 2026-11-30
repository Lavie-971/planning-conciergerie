# Supabase — sources versionnées

## Fonctions Edge

- `functions/voice-assistant/` : assistant vocal (version 38). Le contexte des demandes de ménage croise maintenant les événements Agenda et les départs de réservation. Tests locaux : `node --experimental-strip-types supabase/functions/voice-assistant/index.test.mjs` (Node ≥ 22).
- `functions/resolve-site-images/` : résolution des images du site public.
- `functions/sync-calendars/` : import horaire des calendriers iCal Airbnb / Booking.com.
- Trois autres fonctions sont déployées dans Supabase mais leurs sources doivent encore être récupérées et versionnées : `public-booking-requests`, `issue-guest-review`, `submit-guest-review`.

## Migrations

- Les migrations SQL présentes ici sont les migrations versionnées dans GitHub.
- Le projet Supabase contient un historique de 46 migrations appliquées au 30 novembre 2026 ; l'historique SQL complet n'est pas encore reconstitué dans ce dépôt.
- Ne jamais rejouer les migrations historiques sur la base de production. Les migrations nouvelles doivent être ajoutées ici et appliquées une seule fois à Supabase.

## Sécurité des fonctions privilégiées

Les implémentations `SECURITY DEFINER` sont conservées dans le schéma non exposé `private`. Les RPC publiques historiques sont des wrappers `SECURITY INVOKER` afin de préserver les appels existants tout en limitant l'exposition. Les liens propriétaires sont gérés par chaque compte approuvé uniquement pour ses propres logements.

Les fonctions sont déployées depuis Supabase. Vérifier les versions et les secrets avant tout redéploiement.
