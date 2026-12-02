# Données personnelles de l'assistant vocal — registre technique

Dernière revue : 2 décembre 2026.

Ce document décrit le flux technique observé dans `supabase/functions/voice-assistant/index.ts`. Ce n'est **pas** une politique de confidentialité ni un avis juridique prêt à publier.

## 1. Finalité et déclenchement

L'utilisateur approuvé déclenche volontairement l'assistant vocal ou le chat vocal. La fonction vérifie le JWT, puis le statut `user_profiles.status = approved`, applique une limitation par compte et transmet une version réduite du contexte au fournisseur IA pour interpréter la commande.

## 2. Données envoyées aux fournisseurs IA

La fonction applique une liste blanche de champs avant l'envoi. Le contexte peut contenir :

- **Logements** : identifiants, nom, type, commune/localisation, nombre de chambres, capacité, durée de ménage, taux de commission.
- **Réservations** : identifiants, logement associé, nom du client (`client`), dates d'arrivée/de départ, nombre de voyageurs, statut, plateforme/source, total, prix/nuit, commission, acompte, horaires, facture/titre et libellés/prix de prestations.
- **Agenda** : identifiant, titre, description nettoyée, dates/heures, catégorie et logement associé.
- **Contexte** : date du jour, listes de statuts et de sources.

Les champs de téléphone et d'e-mail des réservations ne figurent pas dans la liste blanche envoyée. Les descriptions Agenda sont nettoyées des adresses e-mail et numéros de téléphone. Les adresses postales détaillées et coordonnées structurées ne sont pas ajoutées au contexte vocal. Le nom du client, les dates de séjour et les informations financières restent néanmoins des données personnelles ou potentiellement confidentielles.

## 3. Sous-traitants et ordre d'appel

1. **Google — Gemini API** : appelé en premier lorsque `GEMINI_API_KEY` est configurée. Les modèles disponibles sont définis dans `GEMINI_MODELS` dans le code.
2. **Groq — GroqCloud** : appelé seulement si Gemini échoue et si `GROQ_API_KEY` est configurée. Le code utilise actuellement `openai/gpt-oss-120b`.

Le secours Groq n'est donc pas systématique : une requête qui réussit chez Gemini n'est pas envoyée à Groq.

## 4. Conditions contractuelles et conservation à vérifier

### Google Gemini API

Les conditions Gemini API en vigueur depuis le 23 mars 2026 indiquent que les applications mises à disposition d'utilisateurs situés dans l'EEE, en Suisse ou au Royaume-Uni doivent utiliser uniquement les **Paid Services**. Pour Gemini API, l'accès relève des Paid Services uniquement via un projet Google Cloud associé à un compte Cloud Billing actif. Pour les Paid Services, Google indique ne pas utiliser les prompts/réponses pour améliorer ses produits, mais peut les journaliser pendant une durée limitée pour la sécurité, les violations de politique et les obligations légales ; le stockage transitoire peut avoir lieu dans les pays où Google ou ses agents opèrent.

**Action avant commercialisation :** vérifier dans Google AI Studio / Google Cloud que la clé `GEMINI_API_KEY` appartient bien à un projet avec Cloud Billing actif si l'application est proposée à des utilisateurs EEE/CH/UK. Cela peut entraîner des frais selon l'utilisation et le modèle ; ne pas activer sans définir des alertes/budgets et vérifier les tarifs. Si le maintien d'un fonctionnement strictement gratuit est impératif, faire valider une solution alternative conforme ou désactiver Gemini pour les utilisateurs concernés.

Références : [Gemini API Additional Terms — Use Restrictions](https://ai.google.dev/gemini-api/terms#use-restrictions), [Paid Services et traitement des données](https://ai.google.dev/gemini-api/terms#paid-services).

### GroqCloud

Groq indique que les requêtes d'inférence ne sont pas conservées par défaut, mais que des entrées/sorties peuvent être temporairement conservées pour les besoins de fiabilité ou de lutte contre les abus, jusqu'à 30 jours selon sa documentation. Groq propose un réglage Zero Data Retention (ZDR). Sa documentation indique aussi que les données client retenues sont stockées dans des buckets GCP aux États-Unis ; les transferts applicables peuvent s'appuyer sur des clauses contractuelles types. Groq publie un accord de traitement des données et une liste de sous-traitants.

**Action avant commercialisation :** vérifier et, si disponible sur le compte, activer ZDR dans Groq Data Controls ; conserver une preuve de l'état du réglage, examiner le DPA et la liste des sous-traitants, et confirmer les garanties de transfert vers les États-Unis.

Références : [Groq — Your Data](https://console.groq.com/docs/your-data), [Groq DPA](https://console.groq.com/docs/legal/customer-data-processing-addendum), [Sous-traitants Groq](https://trust.groq.com/subprocessors).

## 5. Conservation par Planning Conciergerie

Dans le code Edge Function examiné, la phrase et le contexte ne sont pas explicitement insérés dans une table applicative. La fonction produit toutefois des journaux opérationnels et Supabase conserve des logs selon la configuration et le forfait du projet. Le stockage éventuel de l'historique de conversation côté navigateur doit être contrôlé séparément.

À compléter avant publication d'une politique :
- durée de conservation des logs Supabase et procédure de purge ;
- présence ou non d'un historique vocal/chat conservé dans le navigateur ou la base ;
- durée de conservation des données de réservation dans Planning Conciergerie ;
- identité et coordonnées du responsable de traitement, contact RGPD et procédure d'exercice des droits ;
- base légale, information des gérants/propriétaires et information des voyageurs dont le nom apparaît dans les réservations ;
- localisation des traitements et garanties contractuelles de transfert pour chaque fournisseur.

## 6. Mesures techniques observées

- Fonction accessible uniquement à un utilisateur authentifié et approuvé.
- Limitation de fréquence par compte avant appel IA.
- Liste blanche des champs et nettoyage des descriptions Agenda.
- Gemini appelé en premier ; Groq seulement en secours.
- Pas de clé fournisseur dans le navigateur : les clés sont lues dans les secrets Edge Function.
- Les erreurs et événements opérationnels sont journalisés, mais la phrase complète n'est pas volontairement écrite dans un journal par le flux normal.

## 7. Décision de mise en production

Ne pas présenter l'assistant vocal comme « sans transfert de données » ou « sans conservation ». Avant d'ouvrir l'application à des clients SaaS, terminer les actions des sections 4 et 5 et publier une politique de confidentialité complète, relue et adaptée à l'identité juridique réelle de l'exploitant.
