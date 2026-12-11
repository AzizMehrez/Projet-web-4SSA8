# JobBoard — Microservices Platform

[![Java](https://img.shields.io/badge/Java-17-ED8B00?logo=openjdk&logoColor=white)](https://openjdk.org/)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.3.5-6DB33F?logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot)
[![Node](https://img.shields.io/badge/Node-20+-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Python](https://img.shields.io/badge/Python-3.12+-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)](https://docs.docker.com/compose/)

> **ESPRIT · AWD 2026–2027**  
> Recruitment platform as a **polyglot microservices** system (Spring Cloud + Node + Python), with graded ateliers and Symfony/Spring monolith references.

**Repository:** [github.com/AzizMehrez/Projet-web-4SSA8](https://github.com/AzizMehrez/Projet-web-4SSA8)

---

## Project overview

JobBoard lets companies publish categorized offers, candidates apply and track status, recruiters schedule interviews, and a notification service reacts to domain events.

The product runtime lives under **`Backend/`**. Graded workshop trees (`chapitre-*`, `atelier-*`) remain for teaching. `JobBoard_Symfony_6_4/` and `BackEndRestFul_SpringBoot/` are reference monoliths.

## Architecture

```text
Client / Postman / Swagger / Symfony
              │
              ▼
       API Gateway :8080
              │
   ┌──────────┼──────────┬────────────┬──────────────┐
   ▼          ▼          ▼            ▼              ▼
ms-candidate ms-job  ms-application ms-interview  ms-notification
 :8081 MySQL :8082   :8083 Postgres :8084 Mongo   :8085 FastAPI
             MySQL
              │
              ▼
 Eureka :8761 · Config :8888 · RabbitMQ · Keycloak :8180
```

## Tech stack

| Layer | Technology |
|---|---|
| Java MS | Spring Boot 3.3.5, Spring Cloud 2023.0.3, JPA, OpenFeign, AMQP |
| Edge | Spring Cloud Gateway, Eureka, Config Server, Resilience4j CB |
| Interview | Node 20, Express, Mongoose, Eureka JS client |
| Notification | Python 3.12, FastAPI, aio/pika-style RabbitMQ consumers |
| Data | MySQL ×2, PostgreSQL, MongoDB, RabbitMQ |
| IAM (lab) | Keycloak 25 |
| Reference UI | Symfony 6.4 Twig |

## Features

- Candidate + Address full CRUD (`ms-candidate`)
- Job + Category full CRUD (`ms-job`) with RabbitMQ `jobQueue` publish
- Candidate console consumer for new job offers (Chapitre 7)
- Application create/list/update/status with Feign validation + outbox events
- Interview schedule/list/cancel (Node + Mongo)
- Notification consumers + HTML email templates (lab SMTP)
- Gateway dynamic routing, Random LB on candidates, CircuitBreaker fallback
- Standalone ateliers: API Gateway, Keycloak, Eureka, Actuator

## Folder structure

```text
Backend/                      # Product platform (run this)
chapitre-5-API-gateway/       # Graded Gateway atelier
chapitre-8-atelier-1/         # Keycloak on Gateway atelier
chapitre-8-atelier-2/         # Keycloak on Candidat MS atelier
atelier-eureka-server/        # Eureka atelier
atelier-observabilite-actuator/
JobBoard_Symfony_6_4/         # Symfony reference (+ Prosit1 livrables)
BackEndRestFul_SpringBoot/    # Spring monolith reference
Frontend/                     # SPA placeholder (future)
Documentation/ Prosit2/ docs/ # Design docs, plans, oral pack
```

## Requirements

- JDK 17+, Maven 3.9+
- Node.js 20+ (interview)
- Python 3.12+ (notification)
- Docker Desktop (recommended for DBs / RabbitMQ / Keycloak)

## Installation

```bash
git clone https://github.com/AzizMehrez/Projet-web-4SSA8.git
cd Projet-web-4SSA8
cd Backend
mvn -q -DskipTests package
cd ms-interview && npm ci && cd ..
cd ms-notification && python -m venv .venv && .venv/Scripts/activate  # Windows
pip install -r requirements.txt
```

## Environment variables

Copy examples; never commit real secrets.

| Service | File | Notes |
|---|---|---|
| Interview | `Backend/ms-interview/.env.example` | Mongo, Eureka, RabbitMQ |
| Notification | `Backend/ms-notification/.env.example` | RabbitMQ, SMTP (lab) |
| Compose | `Backend/docker-compose.yml` | Demo passwords labeled as lab-only |

## Database setup

```bash
cd Backend
docker compose up -d mysql-candidate mysql-job postgres-application mongo-interview rabbitmq
```

| DB | Host port | Database |
|---|---|---|
| MySQL candidate | 3307 | `candidate_db` |
| MySQL job | 3308 | `job_db` |
| Postgres application | 5433 | `application_db` |
| Mongo interview | 27017 | `interview_db` |

JPA/Hibernate `ddl-auto=update` creates schemas on first start. H2 profiles exist for offline Java demos.

## Run instructions

```bash
# Infra
cd Backend && docker compose up -d mysql-candidate mysql-job postgres-application mongo-interview rabbitmq keycloak

# Platform (separate terminals or start-all scripts)
mvn -pl eureka-server spring-boot:run
mvn -pl config-server spring-boot:run
mvn -pl ms-candidate spring-boot:run
mvn -pl ms-job spring-boot:run
mvn -pl ms-application spring-boot:run
mvn -pl api-gateway spring-boot:run
cd ms-interview && npm start
cd ms-notification && uvicorn app.main:app --host 0.0.0.0 --port 8085
```

Scripts: `Backend/start-all.sh`, `Backend/start-all.bat`.

### Service ports

| Service | Port |
|---|---|
| Gateway / Swagger | 8080 |
| Eureka | 8761 |
| Config | 8888 |
| Candidate / Job / Application / Interview / Notification | 8081–8085 |
| RabbitMQ UI | 15672 (`guest`/`guest`) |
| Keycloak | 8180 (`admin`/`admin`) |

## Build instructions

```bash
cd Backend && mvn -DskipTests package
```

Full stack images: `docker compose up --build` from `Backend/` (heavy; needs Docker resources).

## Testing

- Java: `mvn -pl <module> test` (add tests as modules grow)
- Notification: `cd Backend/ms-notification && pytest`
- Smoke via Gateway:
  - `GET http://localhost:8080/api/jobs`
  - `POST http://localhost:8080/api/jobs` → check candidate logs for `jobQueue`
  - `GET http://localhost:8080/api/candidates`
  - `GET http://localhost:8085/health`

## Deployment

Lab-oriented Compose is the supported deploy path. For a shared environment: build JARs + Node/Python images, inject secrets via env, disable demo Keycloak passwords, enable Gateway JWT using patterns from `chapitre-8-atelier-1`.

## Screenshots

| Capture | Location |
|---|---|
| Eureka dashboard | `atelier-eureka-server/captures/` |
| Actuator health | `atelier-observabilite-actuator/captures/` |
| Gateway Swagger | *(capture locally at `/swagger-ui.html`)* |

## API documentation

- Aggregated Swagger: `http://localhost:8080/swagger-ui.html`
- Atelier Postman: `chapitre-5-API-gateway/postman/`
- Main routes: `/api/candidates`, `/api/addresses`, `/api/jobs`, `/api/categories`, `/api/applications`, `/api/interviews`, `/api/notifications`

## Security

- Passwords in Compose are **lab demos only**
- Graded Keycloak JWT: `chapitre-8-atelier-1`, `chapitre-8-atelier-2`
- Product Gateway does not force JWT by default (local CRUD demos)
- Validation on write DTOs; Feign checks remote candidate/job existence for applications

## Troubleshooting

| Symptom | Fix |
|---|---|
| MS not in Eureka | Start Eureka first; wait for registration |
| DB connection refused | `docker compose ps`; check ports 3307/3308/5433/27017 |
| `jobQueue` silent | Start RabbitMQ + candidate before posting jobs |
| Interview 500 | Mongo up; check `ms-interview` `.env` |
| Notification not consuming | Align exchange `jobboard.exchange`; check `.env` / Compose `RABBITMQ_HOST` |
| Gateway 404 | Path must match `/api/...` prefixes above |

## Pedagogical workshops

| Folder | Topic |
|---|---|
| `chapitre-5-API-gateway/` | Dynamic Gateway, LB, Swagger, CircuitBreaker |
| `chapitre-8-atelier-1/` | Keycloak on Gateway |
| `chapitre-8-atelier-2/` | Keycloak on Candidat MS |
| `atelier-eureka-server/` | Service discovery |
| `atelier-observabilite-actuator/` | Actuator / health |

## Contributors

| Member | Area |
|---|---|
| Mohamed Aziz Mehrez | ms-candidate / integration |
| Mohamed Rayen Sboui | ms-job |
| Maryem Slatni | ms-application |
| Mohamed Ezzedine Zouiten | ms-interview |
| Dhia Jbali | ms-notification |
| Samer | Platform (Gateway, Eureka, Config, Keycloak) |

## License

Academic / ESPRIT AWD coursework. See repository policy for redistribution.

## Future improvements

- SPA under `Frontend/` with Keycloak login
- Enforce JWT on JobBoard Gateway (prod profile)
- Flyway/Liquibase instead of `ddl-auto`
- Expand automated tests and CI pipeline
- Harden secrets and TLS for non-lab deploys
