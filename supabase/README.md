# Supabase — sources versionnées

## État de référence

Dernière vérification : **2 décembre 2026**.

- Projet Supabase : `pezxvjollptmwmadykfk` (PostgreSQL 17.12, région eu-west-1).
- Les 58 migrations historiques ont été récupérées depuis la base et sont conservées sans modification dans `supabase/migrations-archive/legacy/`.
- La baseline consolidée a été rejouée avec succès dans Supabase PostgreSQL 17.12 isolé. Le test [46524965819](https://github.com/Lavie-971/planning-conciergerie/actions/runs/46524965819) a validé le schéma public/private, les ACL, les politiques Storage séparées, l'audit des DML historiques et la simulation Supabase CLI v3.4.0 du passage de 58 versions à une baseline `20261130150000`.
- Une sauvegarde chiffrée fraîche ([46524841320](https://github.com/Lavie-971/planning-conciergerie/actions/runs/46524841320)) et sa restauration réelle ([46525376785](https://github.com/Lavie-971/planning-conciergerie/actions/runs/46525376785)) ont réussi.
- La baseline et vingt-trois migrations de suivi sont enregistrées en production. Le registre de production contient vingt-quatre versions actives.
- Le workflow `Supabase production baseline verification` compare le registre distant aux migrations actives et lance `db push --dry-run` pour détecter les écarts.
- La baseline est intégrée dans `main` ; les 58 migrations historiques restent archivées et les migrations correctives postérieures sont conservées dans le dossier actif.
- Les politiques Storage à appliquer avec le rôle administrateur approprié et le backfill optionnel de `public_listings` sont conservés dans `supabase/operations/`.

## Fonctions Edge

Les six fonctions déployées ont été comparées au contenu de leurs sources GitHub le 2 décembre 2026 pour les fonctions modifiées. Les versions ci-dessous sont celles vérifiées après les corrections.

Versions actuellement observées :

- `voice-assistant` : v48. Vérification JWT activée.
- `sync-calendars` : v17. Vérification JWT désactivée ; le cron utilise le secret dédié `cron_sync_calendars_secret` stocké dans Vault et vérifié par RPC serveur. Les synchronisations manuelles sont limitées à une demande par compte toutes les 10 minutes.
- `resolve-site-images` : v18. Vérification JWT désactivée ; les accès sont contrôlés par la fonction.
- `public-booking-requests` : v14. Vérification JWT désactivée ; les accès publics sont contrôlés par les règles métier et la limitation HMAC des IP.
- `issue-guest-review` : v14. Vérification JWT activée.
- `submit-guest-review` : v8. Vérification JWT désactivée ; la validation repose sur le jeton d'avis et la limitation HMAC des IP.

Les réglages JWT sont enregistrés dans [config.toml](config.toml). Les versions sont un instantané au 2 décembre 2026, après les derniers déploiements. Les numéros de version ci-dessus sont un instantané daté, pas une source de vérité permanente. Après chaque déploiement, vérifier la version dans le tableau de bord Supabase et comparer le fichier déployé à la source.

## Migrations

- Le dossier actif contient 24 migrations : la baseline `20261130150000` et les 23 migrations correctives jusqu'à `20261202225845`. Les 58 migrations historiques sont conservées dans `migrations-archive/legacy/`.
- La production référence les 24 versions actives dans `supabase_migrations.schema_migrations`.
- Les fichiers historiques ont été récupérés depuis les tableaux `statements` de l'ancien registre et conservés sans modification ; ils ne sont pas rejoués.
- Une migration historique porte un nom de fichier incohérent : `20261129224033_20261130100000_secure_public_listings_view.sql`. Sa version enregistrée est `20261129224033`. Le fichier est conservé tel quel dans l'archive.
- Le détail figure dans [MIGRATION_HISTORY.md](MIGRATION_HISTORY.md).

## Fréquence de synchronisation côté application

Dans `index.html`, le statut du profil est contrôlé à la connexion puis toutes les 5 minutes pendant une session active. La vérification des demandes de réservation provenant du site public est également espacée à 5 minutes, onglet visible uniquement. Les contrôles d'autorisation côté serveur restent obligatoires ; le cache de session n'est jamais utilisé comme contrôle de sécurité.

## Abonnements SaaS

Les tables de plans, abonnements, événements d’usage, alertes et contrôles de santé sont en place avec RLS. Les administrateurs peuvent consulter les abonnements et usages ; chaque client ne lit que ses propres données. Elles sont encore vides et aucun paiement automatique n’est activé : les tarifs, limites de logements/sites et le mode de paiement doivent être validés avant d’activer la souscription commerciale.

## Types de base

`database.types.ts` est généré depuis le schéma Supabase et doit être régénéré après toute modification de table ou de vue. Le workflow [Supabase database types check](../.github/workflows/supabase-types-check.yml) régénère les types depuis la base de production et échoue si le fichier versionné diffère. Il utilise le secret GitHub `SUPABASE_DB_URL` et la CLI Supabase 2.122.1 (branche stable v2) explicitement épinglée. Le fichier a été régénéré le 30 novembre 2026 ; il contenait auparavant une table publique manquante (`public_listing_availability_rate_limits`).

## Sécurité des fonctions privilégiées

Les implémentations `SECURITY DEFINER` des RPC administratives et propriétaires sont conservées dans le schéma non exposé `private`. Les RPC publiques historiques sont des wrappers `SECURITY INVOKER` afin de préserver les appels existants. Les liens propriétaires sont gérés par chaque compte approuvé uniquement pour ses propres logements. Chaque jeton donne accès à un seul logement précis, sans regroupement par e-mail ; le portail reste accessible par jeton aléatoire, haché, expirant et limité en fréquence, et il est bloqué si le compte est suspendu.

Les fonctions `public-booking-requests` et `submit-guest-review` utilisent HMAC-SHA-256 pour dériver le hash IP. Elles acceptent le secret Edge Function `RATE_LIMIT_HMAC_SECRET`. Tant qu'il n'est pas configuré, elles utilisent temporairement la clé service-role comme clé HMAC et émettent un avertissement : cette solution de repli doit être supprimée après configuration.

**Configuration à terminer dans le tableau de bord Supabase :**
1. Générer une valeur aléatoire de 32 octets minimum sur un poste de confiance avec `openssl rand -hex 32`.
2. Dans Supabase → Edge Functions → Secrets, ajouter `RATE_LIMIT_HMAC_SECRET` avec cette valeur.
3. Utiliser exactement la même valeur pour les deux fonctions ; ne pas la mettre dans GitHub, dans le code, dans le navigateur ou dans un message.
4. Redéployer `public-booking-requests` et `submit-guest-review` si la plateforme ne recharge pas les secrets à chaud, puis vérifier les logs : l'avertissement de repli doit avoir disparu.

Ne pas changer le secret ensuite sans planifier la rotation : les anciens hashes IP ne correspondront plus aux nouveaux et les quotas en cours repartiront de zéro. Le fichier [`.env.example`](../.env.example) documente le nom de la variable sans contenir de valeur réelle.

Les sites, annonces, photos signées, disponibilités publiques et avis associés sont également masqués lorsque le compte gestionnaire est suspendu. La réactivation du compte restaure leur visibilité sans modifier les contenus.

## Sauvegardes chiffrées

Le workflow [Encrypted Supabase backup](../.github/workflows/supabase-encrypted-backup.yml) sauvegarde PostgreSQL et tous les objets Storage, chiffre l'archive en AES-256 et conserve l'artefact GitHub pendant **30 jours**. Il est planifié quotidiennement à 04:17 UTC et peut être lancé manuellement depuis GitHub Actions. Une copie R2 hors GitHub est facultative : si aucun secret R2 n'est défini, la copie GitHub chiffrée réussit seule ; si une configuration R2 partielle est présente, le workflow échoue explicitement.

Le dépôt GitHub est public : les artefacts accessibles depuis les exécutions publiques peuvent être téléchargés par les personnes ayant accès au dépôt. Leur contenu doit donc rester chiffré avant téléversement ; la passphrase est un secret critique, long et unique. Ne jamais publier la passphrase, le dump ou les données en clair.

Le secret GitHub `SUPABASE_DB_URL` doit contenir l'URI PostgreSQL actuelle du projet. Pour GitHub Actions sur l'offre Free, utiliser la **Session pooler** Supabase (hôte fourni par le tableau de bord, port `5432`) et le nom d'utilisateur `postgres.pezxvjollptmwmadykfk`. Le script `scripts/prepare-supabase-db-url.py` normalise ce nom d'utilisateur, force SSL et encode les caractères réservés du mot de passe sans afficher l'URI.

Le workflow [Supabase backup connection check](../.github/workflows/supabase-backup-connection-check.yml) teste la connexion réelle sans modifier la base. Si PostgreSQL refuse l'authentification après normalisation, mettre à jour le secret `SUPABASE_DB_URL` avec le mot de passe actuel de la base depuis Supabase → Connect → Session pooler. Ne pas publier le mot de passe dans le dépôt, les logs ou la conversation. Ne réinitialiser le mot de passe de la base que si le mot de passe actuel est perdu, car cette action invalide les connexions utilisant l'ancien mot de passe.

## Règles de maintenance

- Préserver l'application existante et modifier les fichiers de manière ciblée.
- Garder le projet compatible avec le forfait Supabase Free.
- Chaque modification SQL doit avoir une migration versionnée et être vérifiée après application.
- Chaque Edge Function doit avoir sa source synchronisée entre GitHub et Supabase.
- Ne pas supprimer un bucket Storage sans recherche exhaustive de ses références et contrôle des objets.

## Vérification des privilèges anonymes

La migration `20261202121712_restrict_public_default_privileges.sql` retire les droits par défaut `anon` et `authenticated` sur les futures tables, séquences et fonctions du schéma `public`. Elle retire également à `anon` les droits directs sur les séquences existantes, sans supprimer les lectures publiques explicitement accordées aux vues et colonnes nécessaires au site.


**Limite identifiée :** le rôle de création `supabase_admin` conserve encore ses propres ACL par défaut permissives dans le schéma `public`. La connexion d'administration utilisée ici n'a pas le droit de modifier les privilèges par défaut de ce rôle (PostgreSQL renvoie `permission denied to change default privileges`). La migration a donc durci les créations effectuées par `postgres`, et le contrôle vérifie les droits effectifs actuels de `anon`, mais cette ACL gérée par `supabase_admin` reste à faire examiner avec un accès disposant des droits sur ce rôle. Ne pas considérer ce point comme entièrement résolu.

Le contrôle automatisé [check-anon-privileges.sql](../scripts/check-anon-privileges.sql) vérifie les fonctions exécutables par `anon`, les droits d'écriture directs, les séquences et les ACL par défaut. Les seules fonctions privilégiées encore exécutables par `anon` sont `owner_portal_get` (accès par jeton) et les deux helpers `private.is_public_listing_active` / `private.is_user_approved` appelés par les politiques RLS publiques. Le workflow **Core contract checks** exécute ce contrôle sur chaque push `main` à l'aide du secret GitHub `SUPABASE_DB_URL`.


## Portail propriétaire, avis et exposition publique — mise à jour du 2 décembre 2026

- Les liens propriétaires sont désormais strictement liés à `owner_access_tokens.apartment_id`. L'adresse e-mail du propriétaire ne sert plus de clé de regroupement.
- Le jeton des nouveaux liens est placé dans le fragment URL (`#token=…`), jamais dans la query string. Les anciens liens à query sont acceptés temporairement puis nettoyés de la barre d'adresse.
- Les vues publiques sont des vues `security_barrier` contrôlées côté serveur. Les colonnes `user_id`, `apartment_id` et la date réelle de fin de contrat ne sont plus lisibles directement par `anon`; la colonne de compatibilité `contract_end_date` renvoie `NULL`.
- Les avis sont créés uniquement via le parcours de jeton invité, après vérification serveur d'un séjour terminé, confirmé (arrhes ou payé) et non importé par iCal. Le champ `verified_at` et un trigger empêchent de publier les anciens avis non vérifiés. Les propriétaires ne disposent plus du droit INSERT direct et ne peuvent modifier que la visibilité, pas le contenu.
- L'occupation du portail tient compte des dates `contractStartDate` et `contractEndDate`, et les montants sont arrondis au centime.
- Les tables d'agenda n'accordent plus TRUNCATE, REFERENCES ni TRIGGER au rôle `authenticated`. La garde MFA met en cache `auth.uid()` au niveau de la requête.
- Le trigger `auth.users.on_auth_user_created`, le quota de synchronisation manuelle et le job pg_cron avec secret Vault dédié sont inclus dans la chaîne de migrations.

- La migration `20261202224347` ajoute la preuve `verified_at`, interdit la publication d'avis sans réservation confirmée terminée et dépublie les anciens avis sans preuve.
- La migration `20261202224843` supprime de Vault l'ancien secret de projet `cron_sync_calendars_key`, devenu inutilisé après le passage au secret dédié.


Les migrations `20261202225555` et `20261202225700` font passer les vues publiques en `security_invoker` et utilisent des fonctions privées à projection minimale pour préserver les RLS sans exposer `user_id`.

La migration `20261202225845` déplace l'implémentation `SECURITY DEFINER` de `sync_signature()` dans le schéma privé ; la RPC publique reste disponible aux utilisateurs authentifiés en `SECURITY INVOKER`.
