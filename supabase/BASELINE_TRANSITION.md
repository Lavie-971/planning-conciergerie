# Candidate de transition vers une baseline unique

Cette branche est un candidat isolé. Elle n'est pas fusionnée dans main et aucune ligne de l'historique de production n'a été modifiée.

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

## Bascule de production — NON EXÉCUTÉE

1. Prendre et vérifier une sauvegarde chiffrée récente.
2. Vérifier qu'aucune migration n'a été ajoutée depuis la capture.
3. Fusionner cette branche seulement après revue du candidat et des paramètres opérationnels.
4. Pendant une fenêtre de maintenance, utiliser Supabase CLI v3 avec --remote et --yes pour marquer les 58 anciennes versions reverted, puis 20261130150000 applied. Ces commandes modifient uniquement le registre des migrations, pas le schéma SQL.
5. Vérifier supabase migration list --remote, puis supabase db push --dry-run --remote. Ne lancer aucun push réel si une migration ancienne apparaît comme en attente.
6. Recréer le secret Vault et le job Cron séparément, puis tester la synchronisation iCal.
7. Conserver l'archive historique et la sauvegarde jusqu'à validation opérationnelle.

Ne jamais rejouer la baseline sur la base de production existante : elle représente le schéma déjà présent et doit seulement être marquée comme appliquée.
