# Chapitre 7 — Atelier RabbitMQ

Asynchronous communication between **Job-MS** (producer) and **Candidat-MS** (consumer) using RabbitMQ.

When a job offer is created and saved in MySQL, Job-MS publishes:

`Nouvelle offre disponible : <job name>`

Candidat-MS listens on queue `jobQueue` and prints a console notification.

## Projects

| Service | Port | Database | Role |
|---|---|---|---|
| Job-MS | 8081 | MySQL (`job_db`) | Producer — publishes to `jobQueue` |
| Candidat-MS | 8082 | H2 in-memory | Consumer — declares & listens `jobQueue` |

## Stack

- Java 17
- Spring Boot 3.3
- Spring AMQP (`spring-boot-starter-amqp`)
- RabbitMQ 3.13 (management plugin)
- MySQL 8 (Job) / H2 (Candidat)

## 1. Start infrastructure

```bash
cd chapitre-7-rabbitmq
docker compose up -d
```

- RabbitMQ UI: http://localhost:15672 — `guest` / `guest`
- MySQL: `localhost:3306` — root / root — database `job_db`

## 2. Start microservices (order matters)

1. RabbitMQ (+ MySQL)
2. **Candidat-MS first** (declares durable queue `jobQueue`)
3. Job-MS

```bash
# Terminal 1 — Candidat
cd Candidat-MS
mvn spring-boot:run

# Terminal 2 — Job
cd Job-MS
mvn spring-boot:run
```

## 3. Test with Postman

`POST http://localhost:8081/api/jobs`

```json
{
  "name": "Développeur Java",
  "description": "Développement de microservices",
  "available": true,
  "date": "2026-11-16",
  "categoryId": 1
}
```

Categories `1` (Informatique), `2` (Marketing), `3` (Finance) are seeded automatically.

### Expected results

**Job-MS console**

```text
Notification envoyée à RabbitMQ : Nouvelle offre disponible : Développeur Java
```

**Candidat-MS console**

```text
===========================
    NOUVELLE NOTIFICATION
===========================
Nouvelle offre disponible : Développeur Java
===========================
```

**RabbitMQ UI** → Queues → `jobQueue` → 1 consumer when Candidat is running.

## 4. Async queue test

1. Stop **Candidat-MS** only.
2. Create another job via Postman.
3. In RabbitMQ UI, `jobQueue` shows messages **Ready**.
4. Restart Candidat-MS → notification appears and Ready count drops.

## Key classes (atelier)

### Candidat-MS

- `config/RabbitMQConfig.java` — durable queue `jobQueue`
- `consumer/JobConsumer.java` — `@RabbitListener`

### Job-MS

- `producer/JobProducer.java` — `RabbitTemplate.convertAndSend("jobQueue", message)`
- `service/JobService.create()` — save MySQL then publish notification

## Package layout

```text
chapitre-7-rabbitmq/
├── docker-compose.yml
├── README.md
├── Job-MS/
│   └── src/main/java/com/esprit/microservice/job/
│       ├── producer/JobProducer.java
│       ├── service/JobService.java
│       └── controller/JobController.java
└── Candidat-MS/
    └── src/main/java/com/esprit/microservice/candidat/
        ├── config/RabbitMQConfig.java
        └── consumer/JobConsumer.java
```
