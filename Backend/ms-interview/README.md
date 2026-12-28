# ms-interview

Service Node.js de planification d’entretiens.

Port **8084**. Base **MongoDB** `interview_db`. Pas d’entité Application, Job ou Candidate : références `applicationId` et `candidateId`.

## Lancer

Mongo doit tourner (port hôte **27017**).

```bash
cd Backend
docker compose up -d mongo-interview rabbitmq
cd ms-interview
npm ci
npm start
```

Santé : http://localhost:8084/health (alias http://localhost:8084/actuator/health).

`npm start` quitte avec une erreur si Mongo n’est pas joignable. Eureka, le Config Server et RabbitMQ sont optionnels au démarrage local : le service logue un avertissement et continue.

## API (US-12)

Préfixe consommé par la Gateway : `/api/interviews`.

| Méthode | Chemin | Effet |
|---|---|---|
| POST | `/api/interviews` | Planifie (`201`). Corps : `applicationId`, `slot.start`, `slot.end`, `meetingUrl?`, `notes?` |
| GET | `/api/interviews/:id` | Consulte un entretien |
| GET | `/api/interviews?applicationId=` | Liste filtrée |
| PATCH | `/api/interviews/:id` | Annule si `{"status":"CANCELLED"}` |
| PATCH | `/api/interviews/:id/status` | Même annulation |
| DELETE | `/api/interviews/:id` | Annule (`204`), le document reste en `CANCELLED` |

Avant tout `POST`, le service appelle `ms-application` (`GET /api/applications/:id`) avec un timeout de 2 s, 3 tentatives et un circuit breaker (`opossum`). Si la vérification échoue : **503** et **aucune** écriture. Si la candidature n’existe pas : **404** et aucune écriture.

Après enregistrement, publication RabbitMQ de `InterviewScheduled` ou `InterviewCancelled` (échange `jobboard.exchange`, `eventId` UUID). Le mail n’est pas envoyé ici.

La Gateway valide le JWT Keycloak. Les routes de planification et d’annulation lisent `ROLE_RECRUITER` (en-tête `X-Roles` ou claim du Bearer). Sans rôle fourni, le mode local accepte l’appel. `ENFORCE_RECRUITER=true` rend le rôle obligatoire.

## Fiche

Capacité : planifier et annuler un entretien lié à une candidature.

Responsabilité : le document Interview (créneau début/fin, `meetingUrl`, notes, statut `SCHEDULED` ou `CANCELLED`) et les events associés.

Interdit : recréer Application, Job ou Candidate, joindre une autre base, envoyer le mail dans la requête.

Pourquoi séparé : le créneau n’existe qu’après une candidature, avec son propre cycle de vie et un modèle document. Le coupler à `ms-application` mélangerait calendrier et dépôt de candidature.

## Vérification

Depuis Backend/ms-interview avec Node 20 ou plus récent, exécuter
`npm ci`, puis `npm test` et `npm run test:integration`.
Le dernier test télécharge MongoDB au premier lancement et démarre une base
temporaire isolée. Les services HTTP voisins et la publication AMQP sont simulés.

Pour vérifier toute la chaîne, lancer `docker compose up -d --build` depuis Backend.
Connecté comme recruteur via la Gateway, choisir une candidature existante,
planifier un entretien puis l’annuler. Contrôler les deux événements dans Notifications.
Le mode de démonstration de ms-notification désactive SMTP par défaut.

## Livraison des notifications

Les dates incluent le fuseau horaire, par exemple `2027-01-10T09:00:00Z`.
Les liens doivent utiliser HTTP ou HTTPS. Les notes restent dans Interview.
Le motif d’annulation est consultable dans `cancellationReason`.
La liste accepte `page` à partir de zéro et `size` de 1 à 100.

Chaque transition enregistre son événement dans le même document MongoDB.
Le service consulte ms-candidate via CANDIDATE_SERVICE_URL pour adresser le message.
Si le profil ou RabbitMQ est indisponible, la reprise automatique intervient toutes
les cinq secondes. Seule la confirmation du courtier retire le message de MongoDB.
La livraison peut se répéter après une interruption. Le consommateur déduplique
avec eventId. Un profil supprimé ou sans adresse laisse un événement en attente.

La santé HTTP indique la disponibilité de MongoDB. Vérifier aussi le champ rabbitmq.
En production, réserver le port 8084 au réseau interne et passer par la Gateway
pour authentifier les utilisateurs. Le service seul ne valide pas la signature JWT.

## Vérifier les messages avec RabbitMQ local

Depuis ce dossier, avec MongoDB temporaire fourni par le test et RabbitMQ local
sur le port 5672 (compte de démonstration), exécuter dans PowerShell avec un
environnement Python de test actif et le dossier voisin ms-notification présent.

```powershell
python -m pip install jinja2 pydantic-settings email-validator
$env:INTERVIEW_BROKER_TEST = '1'
try { node --test test/app.test.js integration.cjs }
finally { Remove-Item Env:INTERVIEW_BROKER_TEST }
```

Le test utilise des profils fictifs, un échange temporaire et des files exclusives.
Il passe les deux messages reçus au code Python de notification dans un dossier
temporaire, SMTP désactivé, et vérifie la déduplication. Il ne crée aucune
candidature dans JobBoard. En cas de démarrage tardif du registre, Interview
retente son inscription à Eureka dix secondes après chaque échec initial.
