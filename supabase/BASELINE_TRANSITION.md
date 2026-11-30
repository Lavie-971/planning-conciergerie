# Candidate de transition vers une baseline unique

La baseline candidate de cette branche a été rejouée avec succès en environnement isolé et le registre de migrations de production a été basculé de manière atomique le 30 novembre 2026. La branche doit maintenant être fusionnée dans `main` pour aligner le dépôt sur l'état de production. Jusqu'à cette fusion, ne pas lancer de commande de migration depuis `main`, qui contient encore les 58 anciens fichiers actifs.

La production contient désormais une seule entrée dans `supabase_migrations.schema_migrations` : `20261130150000`. Seul ce registre a été modifié ; le SQL de la baseline n'a pas été rejoué sur la base de production et les données applicatives n'ont pas été touchées.

## Contenu de la baseline

- Schéma applicatif public et private, y compris ACL, vues, fonctions, déclencheurs, contraintes, index et politiques RLS.
- Extensions actuellement activées et leurs schémas ; leurs versions exactes figurent dans l'inventaire de cette branche.
- Définitions des buckets Storage site-images et site-images-private.
- Les politiques RLS personnalisées de storage.objects sont livrées séparément dans supabase/operations/storage-policies.sql : cette table appartient à supabase_storage_admin et le rôle de migration postgres n'en est pas propriétaire.
- Aucune réservation, aucun logement, aucun profil, aucun objet Storage, aucun secret Vault ni valeur de clé.

## Historique des migrations

Les 58 fichiers historiques sont conservés sans modification dans supabase/migrations-archive/legacy/. Le dossier actif supabase/migrations/ ne contient que 20261130150000_baseline_current_application_schema.sql.

Le test CI a rejoué la baseline dans PostgreSQL Supabase 17.12 isolé, comparé le schéma public/private et les ACL à la source, simulé les 58 entrées distantes, puis utilisé Supabase CLI v3.4.0 pour marquer les 58 versions reverted et la baseline applied. Le test vérifie ensuite qu'il ne reste qu'une entrée de migration et qu'un db push --dry-run ne propose aucune migration à exécuter.

### DML historiques explicitement examinés

- 20261125143359_create_public_vacation_listings.sql effectue un backfill de données dérivées vers public.public_listings depuis les logements et profils admin approuvés. Le backfill n'est pas exécuté par la baseline. Pour un nouvel environnement après import des logements/profils, le script idempotent optionnel supabase/operations/backfill-public-listings.sql permet de le refaire.
- 20261127222356_fix_public_booking_rate_limit.sql supprime une ancienne ligne de limitation de réservations pour nettoyer un test. Cette suppression n'est pas rejouée.
- Les INSERT/UPDATE/DELETE présents dans les corps des fonctions sont du comportement applicatif à l'exécution, pas des DML exécutés lors de l'application de la migration.

## Configuration opérationnelle à provisionner séparément

- Job Cron sync-calendars-hourly, actif toutes les heures (0 * * * *), avec pg_cron et pg_net.
- Secret Vault cron_sync_calendars_key. Sa valeur n'est jamais exportée ni enregistrée dans GitHub.
- Le job Cron et sa commande ne sont pas inclus dans la baseline. Il faut recréer le secret et le job après déploiement des Edge Functions.
- Les fichiers Storage eux-mêmes restent des données : ils sont couverts par la sauvegarde chiffrée, pas par la migration de schéma.
- Les paramètres Auth, utilisateurs, secrets Edge Functions et paramètres Dashboard restent à provisionner dans le nouveau projet.

L'audit automatisé des 58 migrations est joint dans supabase/baseline-candidates/phase2-migration-audit.json.

## Bascule du registre de production — EXÉCUTÉE

- Sauvegarde chiffrée fraîche : run [46524841320](https://github.com/Lavie-971/planning-conciergerie/actions/runs/46524841320), artefact `supabase-backup-46524841320`, SHA-256 `794544987e5f6a40ff8a1e5892de75ca2eff1f520d752279a45523e4dab16e99`, conservation jusqu'au 30 décembre 2026.
- Restauration réelle de cette sauvegarde : run [46525376785](https://github.com/Lavie-971/planning-conciergerie/actions/runs/46525376785), succès. 21 logements, 172 réservations, 3 profils, 168 métadonnées Storage ; 168 fichiers et leurs empreintes SHA-256 vérifiés.
- Précondition vérifiée : les 58 versions en production correspondaient exactement au registre GitHub.
- Une transaction atomique a remplacé les 58 lignes de `supabase_migrations.schema_migrations` par une seule ligne : `20261130150000` / `baseline_current_application_schema`.
- Contrôle après transaction : 1 ligne de migration ; 21 logements, 172 réservations, 3 profils et 168 objets Storage inchangés.
- La baseline SQL n'a **pas** été exécutée sur la production. Seul le registre de migrations a été mis à jour. La simulation Supabase CLI v3.4.0 en environnement isolé a déjà confirmé le passage 58 → 1 et l'absence de migrations en attente dans cet environnement.

La branche doit maintenant être fusionnée dans `main`. Tant que la fusion n'est pas terminée, le dépôt principal conserve encore les 58 anciens fichiers actifs alors que la production référence la baseline : ne pas lancer de commande de migration depuis `main` pendant cet intervalle.

Les éléments opérationnels hors baseline restent à provisionner/tester séparément : secret Vault `cron_sync_calendars_key`, job Cron `sync-calendars-hourly`, paramètres Auth et secrets des Edge Functions.
