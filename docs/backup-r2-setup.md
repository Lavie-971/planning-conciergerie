# Activer la copie quotidienne des sauvegardes Supabase dans Cloudflare R2

Le workflow GitHub Actions conserve déjà une copie chiffrée pendant 30 jours. Il est maintenant configuré pour lancer une sauvegarde chaque jour à 04:17 UTC et pour envoyer la même archive chiffrée dans un bucket Cloudflare R2 indépendant de GitHub.

## 1. Créer le bucket R2

1. Ouvrir le tableau de bord Cloudflare, puis **Storage & databases → R2 Object Storage**.
2. Créer un bucket, par exemple `planning-conciergerie-backups`.
3. Choisir la juridiction **European Union (EU)** si elle est proposée pour ce compte.
4. Garder le bucket privé : ne pas activer l'accès public.

## 2. Créer les identifiants S3

Dans R2 → **Manage R2 API Tokens** :

1. Créer un token avec **Object Read & Write**.
2. Le limiter uniquement au bucket `planning-conciergerie-backups`.
3. Copier l'Access Key ID, le Secret Access Key et l'endpoint S3 affichés. Le secret ne pourra pas être relu après fermeture de l'écran.
4. Pour un bucket EU, l'endpoint doit être de la forme `https://<ACCOUNT_ID>.eu.r2.cloudflarestorage.com`. Pour un bucket standard, utiliser l'endpoint exact affiché par Cloudflare.

Ne jamais mettre ces valeurs dans le code ou dans une conversation publique.

## 3. Ajouter les quatre secrets dans GitHub

Dans le dépôt **Lavie-971/planning-conciergerie** :

**Settings → Secrets and variables → Actions → New repository secret**

Créer exactement ces quatre secrets :

| Nom du secret | Valeur |
| --- | --- |
| `R2_ENDPOINT` | Endpoint S3 exact affiché par Cloudflare |
| `R2_ACCESS_KEY_ID` | Access Key ID du token R2 |
| `R2_SECRET_ACCESS_KEY` | Secret Access Key du token R2 |
| `R2_BUCKET` | `planning-conciergerie-backups` (ou le nom réellement choisi) |

Les secrets Supabase et la phrase secrète de chiffrement déjà utilisés par le workflow restent inchangés.

## 4. Tester la première copie hors site

Après avoir enregistré les quatre secrets :

1. Ouvrir **Actions → Encrypted Supabase backup**.
2. Cliquer sur **Run workflow**.
3. Vérifier que les étapes « Upload encrypted backup to Cloudflare R2 and verify it » et la comparaison SHA-256 réussissent.
4. Vérifier dans le bucket R2 que le fichier est présent sous le préfixe `planning-conciergerie/YYYY/MM/DD/`.

Le workflow échoue volontairement si les identifiants R2 sont absents ou si l'envoi/la vérification échoue. La copie GitHub aura déjà été enregistrée avant cette étape, mais l'alerte indiquera que la copie externe manque.

## 5. Rétention de 30 jours

Le workflow supprime les objets R2 de ce préfixe qui ont plus de 30 jours lors de chaque sauvegarde réussie. En complément, dans le bucket R2 → **Settings → Object Lifecycle Rules**, ajouter une règle qui cible le préfixe `planning-conciergerie/` et supprime les objets après **30 jours**.

Les deux emplacements conservent donc les archives chiffrées 30 jours. La sauvegarde GitHub et R2 sont indépendantes de la base de production.

## Coût à surveiller

R2 inclut actuellement 10 GB-mois de stockage Standard, 1 million d'opérations Class A et 10 millions d'opérations Class B par mois, sans frais de sortie réseau. Au-delà du quota gratuit, le stockage Standard est facturé 0,015 USD/GB-mois. Le volume dépendra de la taille réelle de chaque archive et de l'ensemble des données Storage exportées. Vérifier le tarif courant avant activation : [tarifs Cloudflare R2](https://developers.cloudflare.com/r2/pricing/).

Documentation : [connexion S3 à R2](https://developers.cloudflare.com/r2/get-started/s3/) · [règles de cycle de vie](https://developers.cloudflare.com/r2/buckets/object-lifecycles/).
