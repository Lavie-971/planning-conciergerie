# Baseline SQL unique — transition réalisée

La baseline consolidée est maintenant intégrée dans `main` par le commit de fusion `e2d3aa884a5d17dff8ddc1d4b6946522f72118cc`.

## État final

- Une seule migration active : `supabase/migrations/20261130150000_baseline_current_application_schema.sql`.
- Les 58 migrations historiques sont conservées sans modification dans `supabase/migrations-archive/legacy/`.
- Le registre de production `supabase_migrations.schema_migrations` contient uniquement la version `20261130150000`.
- Le SQL de la baseline n'a pas été rejoué sur la base de production ; seul le registre des migrations a été mis à jour dans une transaction atomique.
- Après bascule : 21 logements, 172 réservations, 3 profils et 168 objets Storage. Les données applicatives sont restées inchangées.

## Sauvegarde et restauration préalables

- Backup chiffré [46524841320](https://github.com/Lavie-971/planning-conciergerie/actions/runs/46524841320), artefact `supabase-backup-46524841320`, SHA-256 `794544987e5f6a40ff8a1e5892de75ca2eff1f520d752279a45523e4dab16e99`, conservation jusqu'au 30 décembre 2026.
- Restauration réelle [46525376785](https://github.com/Lavie-971/planning-conciergerie/actions/runs/46525376785) réussie. Les 168 fichiers Storage ont passé les contrôles SHA-256 ; la restauration PostgreSQL a retrouvé les 21 logements, 172 réservations et 3 profils.

## Rejeu et validation isolés

Le workflow [46524965819](https://github.com/Lavie-971/planning-conciergerie/actions/runs/46524965819) a :
- rejoué le schéma public/private et ses ACL dans Supabase PostgreSQL 17.12 ;
- restauré le schéma Storage géré comme fixture de test, puis appliqué séparément les politiques personnalisées ;
- vérifié les privilèges par défaut afin de ne pas ajouter d'accès à `anon` et `authenticated` ;
- simulé avec Supabase CLI v3.4.0 le passage de 58 versions historiques à une seule baseline ;
- confirmé une seule entrée de migration et aucun `db push --dry-run` en attente dans l'environnement isolé.

## Vérification CLI en lecture seule sur la production

Le workflow [46526809540](https://github.com/Lavie-971/planning-conciergerie/actions/runs/46526809540) a ensuite utilisé Supabase CLI v3.4.0 contre la vraie base de production, via le pooler Supavisor :

- `supabase migration list --remote` affiche `20261130150000` à la fois en local et à distance.
- `supabase db push --dry-run --remote` répond `Remote database is up to date.`.
- Ce contrôle est strictement en lecture seule ; aucun `db push` réel n'a été exécuté.

## DML historiques explicitement examinés

- `20261125143359_create_public_vacation_listings.sql` effectue un backfill de données dérivées vers `public.public_listings` depuis les logements et profils administrateur approuvés. Le backfill n'est pas exécuté par la baseline. Pour un nouvel environnement après import des logements/profils, le script idempotent optionnel `supabase/operations/backfill-public-listings.sql` permet de le refaire.
- `20261127222356_fix_public_booking_rate_limit.sql` supprime une ancienne ligne de limitation de réservations pour nettoyer un test. Cette suppression n'est pas rejouée.
- Les INSERT/UPDATE/DELETE dans les corps des fonctions sont du comportement applicatif à l'exécution, pas des DML exécutés lors de l'application de la migration.

## Storage et configuration opérationnelle

- Les politiques RLS personnalisées de `storage.objects` sont livrées séparément dans `supabase/operations/storage-policies.sql`, car cette table appartient à `supabase_storage_admin` et le rôle de migration `postgres` n'en est pas propriétaire.
- Les fichiers Storage eux-mêmes restent des données : ils sont couverts par la sauvegarde chiffrée, pas par la migration de schéma.
- Le job Cron `sync-calendars-hourly` et le secret Vault `cron_sync_calendars_key` ne sont pas inclus dans la baseline. Leur commande et leur valeur secrète ne sont pas exportées dans GitHub ; ils restent à provisionner/tester séparément avec les Edge Functions.
- Les paramètres Auth, utilisateurs, secrets Edge Functions et paramètres Dashboard restent à provisionner séparément dans un nouveau projet.

Ne jamais rejouer la baseline sur la base de production existante : elle représente le schéma déjà présent et est déjà marquée comme appliquée.


## Actualisation opérationnelle — 2 décembre 2026

Le document ci-dessus décrit la transition initiale vers la baseline. Depuis, la production a reçu vingt-trois migrations correctives supplémentaires : la base contient maintenant **24 migrations actives** (baseline + 23 suivis), tandis que les 58 migrations historiques restent archivées.

La chaîne de suivi inclut désormais :
- la création idempotente du trigger `auth.users.on_auth_user_created` appelant `public.handle_new_user()` ;
- le job `sync-calendars-hourly` toutes les 15 minutes et son secret dédié `cron_sync_calendars_secret` dans Vault ;
- un quota de synchronisation manuelle par compte (10 minutes) ;
- les restrictions de privilèges publics, la protection des avis et les vues publiques sécurisées.

Le secret Vault est généré pendant l'application de la migration ; aucune valeur secrète n'est versionnée. La commande cron transmet une clé publique de passerelle dans `apikey` et le secret privé uniquement dans `x-cron-secret`. Le code Edge vérifie ce secret via une RPC réservée à `service_role`.

Pour l'état courant, utiliser [README Supabase](README.md) et [MIGRATION_HISTORY.md](MIGRATION_HISTORY.md), qui font foi sur l'inventaire actif.

Les migrations `20261202225555` et `20261202225700` rendent les vues publiques `security_invoker` tout en conservant une projection sans identifiants de tenant.

La migration `20261202225845` déplace la lecture privilégiée des compteurs de synchronisation dans une fonction privée, tandis que la RPC publique est désormais `SECURITY INVOKER`.
