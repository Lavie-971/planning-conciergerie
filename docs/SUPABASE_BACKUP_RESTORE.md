# Sauvegarde et récupération de Planning Conciergerie

## Ce que fait la sauvegarde automatique

Le workflow GitHub Actions `Encrypted Supabase backup` est prévu pour s'exécuter chaque dimanche à 04:17 UTC et peut aussi être lancé manuellement.

Il exporte :
- la base PostgreSQL complète au format `pg_dump` custom ;
- les objets de tous les buckets Supabase Storage accessibles avec la clé de service ;
- les paramètres des buckets dans le manifeste Storage.

Le dossier de sauvegarde est chiffré avec GPG AES-256 avant son envoi dans les artefacts GitHub Actions. Aucun dump ni fichier Storage en clair n'est commité dans le dépôt. Les artefacts sont conservés **30 jours** puis supprimés automatiquement.

**Important pour ce dépôt public :** les artefacts GitHub peuvent être accessibles aux personnes ayant accès au dépôt. Le contenu téléchargeable est donc chiffré. La phrase secrète de chiffrement ne doit jamais être publiée, committée ou envoyée dans une conversation.

## Configuration indispensable une seule fois

Dans GitHub, ouvrir le dépôt, puis :
**Settings → Secrets and variables → Actions → New repository secret**

Créer exactement ces quatre secrets :

| Nom | Valeur à enregistrer |
|---|---|
| `SUPABASE_URL` | URL du projet Supabase : `https://pezxvjollptmwmadykfk.supabase.co` |
| `SUPABASE_DB_URL` | URI de connexion PostgreSQL du projet, avec son mot de passe DB |
| `SUPABASE_SERVICE_ROLE_KEY` | Clé serveur/service-role actuelle du projet Supabase |
| `BACKUP_PASSPHRASE` | Phrase secrète aléatoire d'au moins 32 caractères, conservée séparément hors de GitHub |

Pour obtenir l'URI PostgreSQL : Supabase Dashboard → projet → Connect → Connection string → URI. Si la connexion directe échoue depuis le runner GitHub (notamment à cause de l'IPv6), utiliser la chaîne **Session pooler** fournie par Supabase et son port indiqué dans le tableau de bord. Vérifier que la chaîne inclut le mode SSL requis. Ne jamais coller le mot de passe dans le dépôt ou dans un fichier de configuration.

Pour la phrase secrète, utiliser un gestionnaire de mots de passe et en conserver une copie hors ligne. **Sans cette phrase, une sauvegarde chiffrée est irrécupérable.** Ne pas réutiliser le mot de passe Supabase.

La clé service-role donne des droits étendus sur le projet : elle doit rester uniquement dans GitHub Actions Secrets. Ne jamais la placer dans un fichier du dépôt, un workflow en clair, un ticket ou une conversation.

## Lancer et vérifier la première sauvegarde

Le workflow est planifié chaque dimanche à 04:17 UTC et peut être lancé manuellement. Une modification du workflow lui-même sur la branche `main` déclenche également une exécution de contrôle initiale.

1. Ouvrir l'onglet **Actions** du dépôt.
2. Sélectionner **Encrypted Supabase backup**.
3. Cliquer sur **Run workflow**.
4. Attendre la fin du travail et vérifier que le statut est vert.
5. Ouvrir le run et vérifier la présence de l'artefact `supabase-backup-<run_id>`.

Le workflow échoue volontairement si un secret manque, si le dump PostgreSQL est invalide, si un bucket ou un objet Storage ne peut pas être exporté, ou si le chiffrement ne peut pas être effectué. Il ne publie pas de sauvegarde partielle comme si elle était complète.

## Récupérer une archive chiffrée

Télécharger l'artefact depuis le run GitHub Actions, puis vérifier son intégrité et déchiffrer avec la phrase secrète conservée hors de GitHub :

```bash
sha256sum -c supabase-backup.tar.gz.gpg.sha256
gpg --output supabase-backup.tar.gz --decrypt supabase-backup.tar.gz.gpg
tar -xzf supabase-backup.tar.gz
```

La commande GPG demandera la phrase secrète. Ne pas la mettre directement dans l'historique du terminal.

Le dump PostgreSQL se trouve ensuite dans :
`backup/database/planning-conciergerie.dump`

Les fichiers Storage se trouvent dans :
`backup/storage/<nom-du-bucket>/...`

## Restauration : précautions obligatoires

Ne jamais restaurer directement sur le projet de production pour faire un essai.

1. Créer ou choisir un projet Supabase de restauration compatible.
2. Examiner l'archive et le manifeste.
3. Vérifier la version PostgreSQL et les extensions nécessaires.
4. Restaurer d'abord dans cet environnement isolé, en suivant la procédure Supabase adaptée à la version et aux schémas gérés.
5. Vérifier les utilisateurs, les logements, les réservations, les agendas, les politiques RLS, les fonctions et les fichiers Storage avant toute bascule.

Le fichier `pg_dump` est une archive complète PostgreSQL ; une restauration vers un autre projet Supabase peut nécessiter des adaptations pour les schémas et objets gérés par Supabase. Le workflow `Supabase restore verification` restaure l'archive dans un conteneur Supabase PostgreSQL 17.12 isolé lorsqu'une sauvegarde chiffrée réussit sur `main`, ou lorsqu'il est lancé manuellement. Il contrôle ensuite les tables essentielles, une fonction critique et le nombre d'objets Storage. Un lancement déclenché par une pull request ne lance que la validation syntaxique du vérificateur : le job de restauration est alors ignoré. Un statut vert sur une pull request ne prouve donc pas qu'une sauvegarde a été restaurée.

Les objets Storage sont exportés séparément de la base. Ils doivent être réimportés dans les buckets correspondants et les paramètres des buckets doivent être recréés ou vérifiés. Les URL signées et caches existants ne sont pas des sauvegardes des fichiers.

## Limites

- Les artefacts GitHub sont conservés 30 jours : télécharger périodiquement une copie chiffrée vers un emplacement privé indépendant pour une conservation plus longue.
- Une sauvegarde planifiée ne peut pas être garantie tant que les quatre secrets ne sont pas configurés et qu'un premier run n'a pas réussi.
- Les sauvegardes ne sont pas stockées dans le dépôt Git, les commits ou les pages publiques.


## Baseline et reconstruction depuis zéro

La sauvegarde complète protège les données, mais elle ne remplace pas une migration de départ. Les 58 migrations historiques du dépôt supposent que plusieurs tables et fonctions métier existaient déjà avant leur première version.

Un workflow séparé, **Supabase baseline candidate capture**, capture uniquement le schéma (sans lignes métier), le restaure dans un PostgreSQL Supabase 17.12 isolé et publie le candidat testé sur une branche dédiée. Ce candidat n'est pas une migration active. Ne pas lancer db push et ne pas modifier l'historique de production tant que la stratégie de bascule des 58 migrations historiques n'a pas été revue.


## Première validation réelle réussie — 30 novembre 2026

Les premiers contrôles automatisés complets ont été exécutés avec succès :

- Sauvegarde chiffrée GitHub Actions : run [46517177141](https://github.com/Lavie-971/planning-conciergerie/actions/runs/46517177141), artefact `supabase-backup-46517177141`, 68 063 238 octets, empreinte SHA-256 `291e0bf416f5985d9599b1b99a3cbddbed8d55071e0535d5aec0c3acd0d8b049be`, rétention jusqu'au 30 décembre 2026.
- Restauration réelle de cette archive : run [46517797358](https://github.com/Lavie-971/planning-conciergerie/actions/runs/46517797358), succès. Le checksum de l'archive a été contrôlé, le déchiffrement GPG a fonctionné, puis l'archive PostgreSQL a été restaurée sans erreur dans un PostgreSQL Supabase 17.12 isolé.
- Données retrouvées dans cette restauration : 21 logements, 172 réservations et 3 profils. Les 168 entrées de métadonnées Storage correspondent aux 168 fichiers de l'archive.
- Les 168 fichiers Storage ont été vérifiés individuellement : 68 585 831 octets au total, 168 empreintes SHA-256 vérifiées, aucune entrée sans checksum.
- Candidat de baseline : run [46517472579](https://github.com/Lavie-971/planning-conciergerie/actions/runs/46517472579), succès. Le schéma a été restauré dans un conteneur Supabase PostgreSQL 17.12 vierge. Le manifeste relève 19 tables publiques, 19 tables avec RLS, 32 politiques publiques et 29 fonctions applicatives. Le candidat est conservé sur la branche [phase1/baseline-candidate-46517472579](https://github.com/Lavie-971/planning-conciergerie/tree/phase1/baseline-candidate-46517472579).

**Portée du test Storage :** il vérifie l'intégrité de tous les fichiers sauvegardés et la cohérence du nombre de lignes `storage.objects` après restauration PostgreSQL. Il ne simule pas encore leur réimport dans un service Storage Supabase complet ; lors d'une reprise réelle, les fichiers et les paramètres des buckets doivent être réimportés/vérifiés séparément comme décrit ci-dessus.

**Portée du candidat SQL :** la reconstruction du schéma courant et la répétition de transition sont maintenant validées dans PostgreSQL Supabase 17.12. Le run [46524965819](https://github.com/Lavie-971/planning-conciergerie/actions/runs/46524965819) a simulé le passage de 58 versions historiques à la baseline `20261130150000` avec Supabase CLI 3.4.0 ; la liste ne contenait plus qu'une version et `db push --dry-run` indiquait que la base isolée était à jour. La branche candidate [phase2/baseline-transition-46524965819](https://github.com/Lavie-971/planning-conciergerie/tree/phase2/baseline-transition-46524965819) conserve les 58 fichiers dans `supabase/migrations-archive/legacy/`, la baseline active, les politiques Storage et les scripts d'opérations. Elle n'est pas fusionnée dans `main` : l'historique de production n'a pas été modifié. La bascule réelle reste une opération de maintenance distincte.

## Deuxième validation — répétition de transition réussie

Le workflow [Supabase baseline transition rehearsal](https://github.com/Lavie-971/planning-conciergerie/actions/runs/46524965819) a réussi le 30 novembre 2026.

- Branche candidate : [phase2/baseline-transition-46524965819](https://github.com/Lavie-971/planning-conciergerie/tree/phase2/baseline-transition-46524965819).
- Artefact de preuve : `supabase-baseline-transition-46524965819`, conservé jusqu'au 30 décembre 2026.
- Une migration active candidate : `20261130150000_baseline_current_application_schema.sql`.
- Les 58 fichiers historiques sont archivés sans modification dans `supabase/migrations-archive/legacy/` sur cette branche.
- Le schéma public/private et les ACL ont été comparés après rejeu. Les privilèges par défaut ont été normalisés pendant la restauration pour éviter des droits supplémentaires à `anon` et `authenticated`.
- Le schéma Storage géré par Supabase a été fourni comme fixture de test ; les politiques personnalisées sont livrées séparément dans `supabase/operations/storage-policies.sql`, car `storage.objects` appartient au rôle `supabase_storage_admin`.
- Supabase CLI v3.4.0 a simulé avec succès les 58 versions historiques en état `reverted`, puis la baseline en état `applied`. La liste finale ne contenait que la baseline et `db push --dry-run` indiquait que la base locale était à jour.

Deux opérations de données historiques ont été explicitement examinées et ne sont pas rejouées par la baseline :

- `20261125143359_create_public_vacation_listings.sql` remplit `public.public_listings` à partir des logements et profils administrateur approuvés. Le script optionnel et idempotent `supabase/operations/backfill-public-listings.sql` permet de recréer ces lignes dérivées après import des données dans un nouvel environnement.
- `20261127222356_fix_public_booking_rate_limit.sql` supprime une ancienne ligne de limitation de réservation ; ce nettoyage ponctuel n'est pas rejoué.

## Bascule réelle du registre de migrations — 30 novembre 2026

La sauvegarde préalable et la restauration réelle ont toutes deux réussi :

- Backup chiffré [46524841320](https://github.com/Lavie-971/planning-conciergerie/actions/runs/46524841320), artefact `supabase-backup-46524841320`, SHA-256 `794544987e5f6a40ff8a1e5892de75ca2eff1f520d752279a45523e4dab16e99`, conservation jusqu'au 30 décembre 2026.
- Restauration [46525376785](https://github.com/Lavie-971/planning-conciergerie/actions/runs/46525376785) réussie. Les 168 fichiers Storage ont passé les contrôles SHA-256 ; PostgreSQL restauré contenait 21 logements, 172 réservations, 3 profils et 168 lignes de métadonnées Storage.

Après vérification que les 58 versions de production correspondaient exactement au registre GitHub, une transaction atomique a remplacé les 58 entrées de `supabase_migrations.schema_migrations` par une seule entrée : `20261130150000` / `baseline_current_application_schema`.

Contrôle après opération : 1 entrée de migration ; 21 logements, 172 réservations, 3 profils et 168 objets Storage inchangés. **Seul le registre des migrations a été modifié.** Le SQL de la baseline n'a pas été rejoué sur la base de production.

La répétition Supabase CLI v3.4.0 en environnement isolé a validé le scénario 58 → 1. Le contrôle en lecture seule [46526809540](https://github.com/Lavie-971/planning-conciergerie/actions/runs/46526809540) a ensuite été exécuté contre la production via Supavisor : `supabase migration list --remote` affiche la version `20261130150000` en local et à distance, puis `supabase db push --dry-run --remote` répond `Remote database is up to date.`. Aucun `db push` réel n'a été exécuté.

**La baseline est maintenant intégrée dans `main`** par le commit de fusion `e2d3aa884a5d17dff8ddc1d4b6946522f72118cc`. Le dossier actif contient une seule migration et les 58 migrations historiques sont conservées dans `supabase/migrations-archive/legacy/`. Le registre de production référence la même version `20261130150000`.

Les éléments opérationnels hors baseline restent à provisionner séparément : le secret Vault `cron_sync_calendars_key`, le job Cron `sync-calendars-hourly`, les paramètres Auth et les secrets des Edge Functions.
