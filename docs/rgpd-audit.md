# Audit RGPD — état technique au 2 décembre 2026

> Document de travail interne, pas une politique de confidentialité destinée aux visiteurs. Les éléments marqués « à confirmer » ne doivent pas être présentés comme des engagements juridiques.

## Flux de données observés dans le code

| Service | Données / flux observés | Point à traiter |
|---|---|---|
| Supabase | Comptes, profils, logements, réservations, agenda, demandes publiques, avis et fichiers Storage. Projet actuellement en région eu-west-1. | Confirmer les conditions de sous-traitance, la liste des sous-traitants, les transferts éventuels et les durées de conservation applicables. |
| Google Gemini | L'assistant vocal envoie un contexte filtré : noms de clients, dates, logement, statut, montants, commissions, services et certains événements Agenda. | Confirmer la région, les conditions de traitement, la réutilisation éventuelle pour l'entraînement, la conservation des requêtes et les clauses de transfert. |
| Groq / modèle openai/gpt-oss-120b | Fournisseur de secours appelé si Gemini ne répond pas. Il reçoit un contexte similaire et la demande dictée. | Confirmer les conditions Groq et celles du fournisseur du modèle, la conservation, les sous-traitants et les transferts. |
| Google Fonts | Les pages chargent des feuilles de style et polices depuis fonts.googleapis.com et fonts.gstatic.com. Le navigateur contacte donc Google. | Héberger les polices localement ou documenter ce transfert et son fondement. |
| GitHub Pages | Hébergement statique de l'application et du site public. | Documenter l'hébergeur, les journaux techniques et leurs durées de conservation. |

## Minimisation déjà visible

- L'assistant vocal limite les champs de réservation transmis et exclut explicitement les coordonnées structurées, les adresses des propriétaires et les numéros de vol.
- Les descriptions d'Agenda sont nettoyées pour masquer les adresses e-mail et numéros de téléphone détectés.
- Les avis publics utilisent un jeton à usage unique ; les limites de fréquence sont calculées à partir d'une IP hachée.
- Les fonctions de réservation publique ne renvoient plus les messages SQL bruts.

Ces mesures ne suppriment pas le caractère personnel des noms de clients, dates de séjour, montants et événements transmis aux fournisseurs IA.

## Éléments manquants ou à confirmer avant publication d'une politique

1. Identité légale du responsable de traitement, adresse et moyen de contact.
2. Finalités et bases légales distinctes : gestion des réservations, compte utilisateur, agenda, avis, assistance vocale, prospection éventuelle.
3. Caractère facultatif ou obligatoire de chaque donnée et conséquences d'un refus.
4. Liste définitive des sous-traitants, entités contractantes, pays de traitement et mécanismes de transfert hors EEE.
5. Durées de conservation précises par catégorie : comptes, réservations, demandes publiques, avis, journaux, fichiers, sauvegardes et historiques IA.
6. Procédure pour les demandes d'accès, rectification, effacement, limitation, opposition et portabilité.
7. Information et choix de l'utilisateur avant l'envoi de données de réservation à Gemini ou Groq ; possibilité de désactiver l'assistant vocal.
8. Gestion des cookies et du stockage local, notamment sessions, préférences et données hors ligne.
9. Coordonnées du contact de réclamation et, si nécessaire, du délégué à la protection des données.

## Conservation — constat technique

Le code prévoit des expirations pour certains jetons et demandes en attente, mais aucune politique globale de conservation des réservations, événements Agenda, profils, avis ou historiques envoyés aux fournisseurs IA n'a été identifiée dans les sources examinées. Ne pas annoncer de durée générale avant de l'avoir définie et vérifiée.

## Actions techniques recommandées

- Remplacer les appels Google Fonts par des fichiers de polices hébergés localement.
- Ajouter une page de confidentialité accessible depuis l'application et chaque site public, après validation des informations juridiques et contractuelles.
- Ajouter une information dédiée avant l'usage de l'assistant vocal et permettre de le désactiver.
- Définir et implémenter des règles de purge cohérentes avec les obligations comptables, contractuelles et les sauvegardes.
- Vérifier les paramètres de confidentialité et de conservation de Gemini, Groq et du fournisseur du modèle avant activation commerciale.
