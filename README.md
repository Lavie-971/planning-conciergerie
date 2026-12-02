# Planning Conciergerie

Application web de gestion de conciergerie locative : calendrier, réservations, logements, agenda, suivi financier et espaces propriétaires.

Application statique publiée avec **GitHub Pages**. Les données et fonctions serveur utilisent **Supabase**.

## Démarrer en local

Aucune installation de dépendances n'est nécessaire pour les vérifications actuelles. Il faut Node.js 22 ou supérieur.

```bash
git clone https://github.com/Lavie-971/planning-conciergerie.git
cd planning-conciergerie
npm test
```

Pour ouvrir l'application, servir le dossier à la racine avec un serveur HTTP local (par exemple l'extension Live Server de VS Code). Ouvrir directement index.html en file:// ne reproduit pas le fonctionnement de GitHub Pages et du service worker.

## Tests

- npm test : contrats entre les espaces, migrations Supabase, calculs financiers, service worker, scripts HTML et CSP de la page des avis.
- npm run test:contracts : contrats applicatifs et migrations.
- npm run test:service-worker : règles de cache et exclusions des URL sensibles.
- npm run test:html : vérifications des scripts HTML.
- npm run test:avis-csp : contrôle CSP de la page des avis.

Les tests ne remplacent pas une validation manuelle dans un navigateur après une modification fonctionnelle.

## Déploiement

Les changements poussés sur main déclenchent les workflows GitHub Actions configurés dans .github/workflows/. Le site principal est publié par GitHub Pages.

## Supabase

La configuration et les migrations versionnées sont dans supabase/. Consulter supabase/README.md avant toute opération sur la base.

Ne jamais committer de clés privées, mots de passe, jetons, fichiers .env, sauvegardes contenant des données clients ou exports non chiffrés. Les secrets de déploiement doivent rester dans les paramètres Secrets de GitHub Actions ou dans l'environnement Supabase.

## Règles de contribution

- Modifier les fichiers de façon ciblée et préserver les fonctions existantes.
- Ajouter une migration versionnée pour toute modification SQL.
- Exécuter npm test avant de pousser.
- Ne pas ajouter de dépendance npm si une solution native Node.js suffit.