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

Le workflow **Application integration smoke tests** installe Chromium et exécute `test:browser-bookings` avec Playwright. Ce test ouvre un formulaire navigateur, crée une réservation, vérifie qu'un chevauchement est détecté et qu'il n'est pas ajouté, puis vérifie que des dates accolées et un autre logement restent autorisés. Il exerce la fonction réelle `findOverlaps` de l'application dans un petit formulaire de test isolé ; il ne remplace pas encore un parcours complet authentifié avec Supabase.

## Données personnelles et assistant vocal

Le registre technique des données envoyées par l'assistant vocal, des fournisseurs IA et des vérifications RGPD à terminer avant commercialisation est dans [docs/voice-assistant-data-map.md](docs/voice-assistant-data-map.md). Ce registre n'est pas une politique de confidentialité destinée aux utilisateurs.

## Build et déploiement

Le code source principal reste `assets/js/app.accessibility-20261202.js`. Le workflow **Build versioned application assets** le transforme avec esbuild (minification, sans changer ses dépendances globales), calcule un nom SHA-256, puis régénère automatiquement le `SHELL` du service worker depuis les scripts et feuilles de style réellement référencés dans `index.html` et `owner.html`. Il prépare une branche `build/app-assets-*` pour respecter la règle GitHub qui protège `main` ; le build est testé avant publication. Le paramètre GitHub qui autoriserait Actions à créer lui-même une PR est désactivé : la PR doit donc être ouverte via GitHub (ou l'intégration ChatGPT) avant fusion. Le fichier source reste conservé pour les futures modifications.

Les changements validés sur `main` déclenchent GitHub Pages. Le build esbuild utilise une version épinglée et ne nécessite aucune dépendance ajoutée à l'application au runtime.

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
