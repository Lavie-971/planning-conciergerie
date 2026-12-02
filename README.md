# Planning Conciergerie

Application web de gestion de conciergerie locative : calendrier, réservations, logements, agenda, suivi financier et espaces propriétaires.

Application statique publiée avec **GitHub Pages**. Les données et fonctions serveur utilisent **Supabase**.

## Démarrer en local

Aucune installation de dépendances n'est nécessaire pour les tests Node.js actuels. Il faut Node.js 22 ou supérieur.

```bash
git clone https://github.com/Lavie-971/planning-conciergerie.git
cd planning-conciergerie
npm test
```

Pour ouvrir l'application, servir le dossier à la racine avec un serveur HTTP local (par exemple l'extension Live Server de VS Code). Ouvrir directement index.html en file:// ne reproduit pas le fonctionnement de GitHub Pages et du service worker.

## Tests

`npm test` lance les contrôles suivants :

- `test:quality-security` : contrats de sécurité des aperçus SQL, du HMAC IP, du secret cron, des droits `anon` et des tests à chemins dynamiques.
- `test:backup-policy` : règles de sauvegarde chiffrée et de rétention.
- `test:public-booking-errors` : messages d'erreur publics génériques.
- `test:robustesse-dates` : dates, fuseau Guadeloupe et interactions de confirmation.
- `test:contracts` : contrats entre les espaces, migrations et calculs financiers.
- `test:service-worker` : règles de cache et exclusions des URL sensibles.
- `test:html` : vérifications de syntaxe des scripts HTML.
- `test:avis-csp` : contrôle CSP de la page des avis.
- `test:vacances` : SEO, éditeur et accessibilité du site vacances.
- `test:owner-script` : détection dynamique et syntaxe du script propriétaire.
- `test:voice` : tests unitaires des helpers de l'assistant vocal.
- `test:sync-calendar-auth` : comparaison du secret cron sans comparaison anticipée.
- `test:rate-limit-security` : HMAC des IP et régression de la fonction d'avis public.

Le contrôle des droits SQL de `anon` et du registre des migrations sur la base de production est exécuté dans le workflow **Core contract checks** après les tests applicatifs. Il nécessite le secret GitHub `SUPABASE_DB_URL` et est ignoré sur les pull requests pour ne pas exposer les secrets.

Les tests automatisés ne remplacent pas une validation fonctionnelle réelle dans un navigateur. Un smoke test navigateur complet (création de réservation et chevauchement) reste à ajouter.

## Données personnelles et assistant vocal

Le registre technique des données envoyées par l'assistant vocal, des fournisseurs IA et des vérifications RGPD à terminer avant commercialisation est dans [docs/voice-assistant-data-map.md](docs/voice-assistant-data-map.md). Ce registre n'est pas une politique de confidentialité destinée aux utilisateurs.

## Déploiement

Les changements poussés sur `main` déclenchent les workflows GitHub Actions configurés dans `.github/workflows/`. Le site principal est publié par GitHub Pages.

## Supabase

La configuration et les migrations versionnées sont dans `supabase/`. Consulter [supabase/README.md](supabase/README.md) avant toute opération sur la base.

Ne jamais committer de clés privées, mots de passe, jetons, fichiers `.env`, sauvegardes contenant des données clients ou exports non chiffrés. Le fichier `.env.example` est uniquement un modèle documentaire ; il ne configure pas automatiquement l'application statique.

## Sécurité et contribution

- Lire [SECURITY.md](SECURITY.md) pour signaler une vulnérabilité de façon privée.
- Dependabot vérifie chaque semaine les dépendances GitHub Actions et npm.
- Modifier les fichiers de façon ciblée et préserver les fonctions existantes.
- Ajouter une migration versionnée pour toute modification SQL.
- Exécuter `npm test` avant de pousser.
- Ne pas ajouter de dépendance npm si une solution native Node.js suffit.
