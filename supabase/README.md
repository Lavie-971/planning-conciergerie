# Supabase — sources versionnées

## État de référence

Dernière vérification : **30 novembre 2026**.

- Projet Supabase : `pezxvjollptmwmadykfk` (PostgreSQL 17.12, région eu-west-1).
- Les **58 migrations SQL** présentes dans ce dépôt correspondent aux 58 versions enregistrées dans la base de production.
- Les migrations historiques ont été récupérées depuis la base et versionnées dans GitHub sans être rejouées sur la production.
- La reconstruction d'une base vide depuis ces seules migrations n'est **pas encore validée** : le schéma initial de plusieurs tables métier préexistait aux premières migrations. Ne pas considérer `supabase db reset` comme une procédure de reconstruction fiable avant la mise en place et le test d'une baseline.
- Un candidat de baseline du schéma courant a depuis été capturé puis restauré avec succès dans un conteneur Supabase PostgreSQL 17.12 isolé (19 tables publiques, 19 tables avec RLS, 32 politiques publiques, 29 fonctions applicatives). Il est conservé sur la branche `phase1/baseline-candidate-46517472579` et documenté dans [la procédure de sauvegarde/restauration](../docs/SUPABASE_BACKUP_RESTORE.md). Ce candidat ne remplace pas encore les 58 migrations actives : la transition de l'historique reste à tester séparément.

## Fonctions Edge

Les six fonctions déployées ont été comparées au contenu de leurs sources GitHub le 30 novembre 2026 : les six fichiers `index.ts` étaient identiques.

Versions observées à cette date :

- `voice-assistant` : v45. Vérification JWT activée.
- `sync-calendars` : v12. Vérification JWT désactivée ; la fonction contrôle son secret d'appel.
- `resolve-site-images` : v17. Vérification JWT désactivée ; les accès sont contrôlés par la fonction.
- `public-booking-requests` : v10. Vérification JWT désactivée ; les accès publics sont contrôlés par jetons et règles métier.
- `issue-guest-review` : v8. Vérification JWT activée.
- `submit-guest-review` : v6. Vérification JWT désactivée ; la validation repose sur le jeton d'avis.

Les réglages JWT sont enregistrés dans [config.toml](config.toml). Les numéros de version ci-dessus sont un instantané daté, pas une source de vérité permanente. Après chaque déploiement, vérifier la version dans le tableau de bord Supabase et comparer le fichier déployé à la source.

## Migrations

- Les **58 migrations SQL appliquées** sont présentes dans ce dépôt.
- Elles ont été récupérées depuis les tableaux `statements` de `supabase_migrations.schema_migrations`, puis enregistrées sous leurs versions et noms exacts.
- Les migrations historiques ont été versionnées dans GitHub sans être rejouées sur la base de production.
- Une migration porte un nom de fichier incohérent : `20261129224033_20261130100000_secure_public_listings_view.sql`. Sa version enregistrée est `20261129224033`. Ne pas renommer ce fichier après application ; conserver cette note pour éviter toute confusion.
- Le détail figure dans [MIGRATION_HISTORY.md](MIGRATION_HISTORY.md).

## Fréquence de synchronisation côté application

Dans `index.html`, le statut du profil est contrôlé à la connexion puis toutes les 5 minutes pendant une session active. La vérification des demandes de réservation provenant du site public est également espacée à 5 minutes, onglet visible uniquement. Les contrôles d'autorisation côté serveur restent obligatoires ; le cache de session n'est jamais utilisé comme contrôle de sécurité.

## Abonnements SaaS

Les tables de plans, abonnements, événements d’usage, alertes et contrôles de santé sont en place avec RLS. Les administrateurs peuvent consulter les abonnements et usages ; chaque client ne lit que ses propres données. Elles sont encore vides et aucun paiement automatique n’est activé : les tarifs, limites de logements/sites et le mode de paiement doivent être validés avant d’activer la souscription commerciale.

## Types de base

`database.types.ts` est généré depuis le schéma Supabase et doit être régénéré après toute modification de table ou de vue. Le workflow [Supabase database types check](../.github/workflows/supabase-types-check.yml) régénère les types depuis la base de production et échoue si le fichier versionné diffère. Il utilise le secret GitHub `SUPABASE_DB_URL` et la CLI Supabase 2.122.1 (branche stable v2) explicitement épinglée. Le fichier a été régénéré le 30 novembre 2026 ; il contenait auparavant une table publique manquante (`public_listing_availability_rate_limits`).

## Sécurité des fonctions privilégiées

Les implémentations `SECURITY DEFINER` des RPC administratives et propriétaires sont conservées dans le schéma non exposé `private`. Les RPC publiques historiques sont des wrappers `SECURITY INVOKER` afin de préserver les appels existants. Les liens propriétaires sont gérés par chaque compte approuvé uniquement pour ses propres logements. Le portail propriétaire public reste accessible par jeton aléatoire, haché, expirant et limité en fréquence ; il est bloqué si le compte est suspendu.

Les sites, annonces, photos signées, disponibilités publiques et avis associés sont également masqués lorsque le compte gestionnaire est suspendu. La réactivation du compte restaure leur visibilité sans modifier les contenus.

## Sauvegardes chiffrées

Le workflow [Encrypted Supabase backup](../.github/workflows/supabase-encrypted-backup.yml) sauvegarde PostgreSQL et tous les objets Storage, chiffre l'archive en AES-256 et conserve l'artefact pendant **30 jours**. Il est actuellement planifié chaque dimanche et peut être lancé manuellement depuis GitHub Actions.

Le dépôt GitHub est public : les artefacts accessibles depuis les exécutions publiques peuvent être téléchargés par les personnes ayant accès au dépôt. Leur contenu doit donc rester chiffré avant téléversement ; la passphrase est un secret critique, long et unique. Ne jamais publier la passphrase, le dump ou les données en clair.

Le secret GitHub `SUPABASE_DB_URL` doit contenir l'URI PostgreSQL actuelle du projet. Pour GitHub Actions sur l'offre Free, utiliser la **Session pooler** Supabase (hôte fourni par le tableau de bord, port `5432`) et le nom d'utilisateur `postgres.pezxvjollptmwmadykfk`. Le script `scripts/prepare-supabase-db-url.py` normalise ce nom d'utilisateur, force SSL et encode les caractères réservés du mot de passe sans afficher l'URI.

Le workflow [Supabase backup connection check](../.github/workflows/supabase-backup-connection-check.yml) teste la connexion réelle sans modifier la base. Si PostgreSQL refuse l'authentification après normalisation, mettre à jour le secret `SUPABASE_DB_URL` avec le mot de passe actuel de la base depuis Supabase → Connect → Session pooler. Ne pas publier le mot de passe dans le dépôt, les logs ou la conversation. Ne réinitialiser le mot de passe de la base que si le mot de passe actuel est perdu, car cette action invalide les connexions utilisant l'ancien mot de passe.

## Règles de maintenance

- Préserver l'application existante et modifier les fichiers de manière ciblée.
- Garder le projet compatible avec le forfait Supabase Free.
- Chaque modification SQL doit avoir une migration versionnée et être vérifiée après application.
- Chaque Edge Function doit avoir sa source synchronisée entre GitHub et Supabase.
- Ne pas supprimer un bucket Storage sans recherche exhaustive de ses références et contrôle des objets.
