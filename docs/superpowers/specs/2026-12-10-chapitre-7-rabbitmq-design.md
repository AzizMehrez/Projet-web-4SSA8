# Chapitre 7 — RabbitMQ Design (JobBoard Backend)

**Date:** 2026-12-10  
**Status:** Approved (Approach 1, JobBoard-only)  
**Atelier:** Communication asynchrone Job → Candidat via RabbitMQ (PDF Atelier RabbitMQ)

## Goal

Wire the PDF notification scenario into the existing JobBoard services: when a job is created and saved, `ms-job` publishes a text message to queue `jobQueue`; `ms-candidate` consumes it and prints a console notification. No standalone atelier folder.

## Approach (chosen)

**PDF-faithful flow inside JobBoard packages** (`tn.esprit.awd.*`).

## Out of scope

- Standalone `chapitre-7-rabbitmq/` workshop folder
- JSON DTOs, custom exchanges, or topic routing
- Consuming in `ms-notification` (Python)
- Keycloak / Gateway changes
- Making MySQL save and RabbitMQ publish atomic (outbox)

## Architecture

```text
POST /api/jobs
      │
      ▼
   ms-job :8082
   JobService.create()
      │ save MySQL
      │ publish String → jobQueue
      ▼
   RabbitMQ :5672 (UI :15672)
      │
      ▼
   ms-candidate :8081
   JobConsumer @RabbitListener
      │
      ▼
   Console: NOUVELLE NOTIFICATION
```

| Service | Role | Queue |
|---|---|---|
| `ms-job` | Producer (`JobProducer` + `RabbitTemplate`) | publishes to `jobQueue` |
| `ms-candidate` | Declares durable queue + consumer | `jobQueue` |

## Components

### ms-candidate

- `config/RabbitMQConfig.java` — `JOB_QUEUE = "jobQueue"`, durable `Queue` bean
- `consumer/JobConsumer.java` — `@RabbitListener` prints console banner + message
- `application.yml` — `spring.rabbitmq.host/port/username/password`; enable listener `auto-startup: true`

### ms-job

- `producer/JobProducer.java` — `envoyerNotification(String)` → `convertAndSend("jobQueue", message)`
- `JobService.create()` — after `save`, publish `"Nouvelle offre disponible : " + savedJob.getName()`
- `application.yml` — same RabbitMQ connection props; keep producer-only (listener auto-startup can stay false)

### Infra

- Existing `Backend/docker-compose.yml` RabbitMQ service (ports 5672 / 15672, guest/guest)
- Compose already sets `SPRING_RABBITMQ_HOST=rabbitmq` for both services

## Data / request flow

1. Client `POST /api/jobs` with `JobRequest` (category must exist).
2. `JobService` maps entity, saves to MySQL, builds text message, calls `JobProducer`.
3. Message lands on durable `jobQueue`.
4. `JobConsumer` receives `String` and prints notification.
5. Async test: stop candidate → create job → Ready messages in UI → restart candidate → consume.

## Error handling

- If RabbitMQ is down, publish may fail the create call (PDF assumes broker is up).
- Keep `management.health.rabbit.enabled: false` so Actuator health does not require broker for local starts without messaging.
- Mis-ordered start: declare queue by starting `ms-candidate` before publishing; otherwise default-exchange publish to missing queue may drop the message.

## Testing / deliverables

| Check | Evidence |
|---|---|
| Publish on create | Job console: `Notification envoyée à RabbitMQ : Nouvelle offre disponible : …` |
| Consume | Candidate console: `NOUVELLE NOTIFICATION` + same text |
| Queue | RabbitMQ UI → `jobQueue` with 1 consumer when candidate is up |
| Async buffer | Stop candidate, create job, Ready > 0, restart, Ready drops |

## Git plan

1. Branch `chapitre-7-RabbitMQ` from current workspace base.
2. Commit JobBoard RabbitMQ wiring + this spec/plan.
3. Push to `origin` (`https://github.com/AzizMehrez/Projet-web-4SSA8.git`).

## Success criteria

- Creating a job via `ms-job` publishes the PDF text message.
- `ms-candidate` prints the console notification without a direct REST call from Job.
- Branch `chapitre-7-RabbitMQ` exists on `origin`.
