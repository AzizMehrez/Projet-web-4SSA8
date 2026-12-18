# JobBoard — Microservices Recruitment Platform

[![CI](https://github.com/AzizMehrez/Projet-web-4SSA8/actions/workflows/ci.yml/badge.svg)](https://github.com/AzizMehrez/Projet-web-4SSA8/actions/workflows/ci.yml)
[![Java](https://img.shields.io/badge/Java-17-ED8B00?logo=openjdk&logoColor=white)](https://openjdk.org/)
[![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.3.5-6DB33F?logo=springboot&logoColor=white)](https://spring.io/projects/spring-boot)
[![Spring Cloud](https://img.shields.io/badge/Spring%20Cloud-2023.0.3-6DB33F?logo=spring&logoColor=white)](https://spring.io/projects/spring-cloud)
[![Node](https://img.shields.io/badge/Node-20+-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Python](https://img.shields.io/badge/Python-3.12+-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Symfony](https://img.shields.io/badge/Symfony-6.4-000000?logo=symfony&logoColor=white)](https://symfony.com/)

> **ESPRIT · Advanced Web Development (AWD) 2026–2027 · Team 4SSA8**
> A recruitment platform built as a **polyglot microservices system** (Spring Cloud, Node.js, Python), together with the monolith it evolved from and the graded workshops of the course.

---

## Table of contents

- [Description](#description)
- [Technologies used](#technologies-used)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Installation guide](#installation-guide)
- [Environment variables](#environment-variables)
- [Database setup](#database-setup)
- [API documentation](#api-documentation)
- [Features](#features)
- [Screenshots](#screenshots)
- [Testing](#testing)
- [Deployment](#deployment)
- [Security notes](#security-notes)
- [Troubleshooting](#troubleshooting)
- [Contributors](#contributors)
- [License](#license)

---

## Description

### Objective

JobBoard connects **companies** that publish job offers with **candidates** who apply to them, and supports recruiters through the rest of the hiring flow: application review, interview scheduling and candidate notifications.

### Problem solved

The project started as a **Symfony monolith** (`JobBoard_Symfony_6_4/`): one deployable unit, one shared database, synchronous in-process calls. The course analyses the limits of that design (coupled releases, coarse scaling, a single failure domain). The team then decomposed the domain into **independently deployable services**, each owning its own database and talking to the others over HTTP (through Eureka discovery and an API Gateway) or asynchronously over RabbitMQ.

### Main features

- Candidate and address management (`ms-candidate`)
- Job offer and category management, with a "new job" broadcast (`ms-job`)
- Job applications validated against the candidate and job services, with lifecycle events (`ms-application`)
- Interview scheduling and cancellation (`ms-interview`)
- Event-driven e-mail notifications with idempotency and an audit log (`ms-notification`)
- Single entry point, load balancing and circuit breaker (`api-gateway`); service discovery (`eureka-server`); centralized configuration (`config-server`)
- **Web app** (`Frontend/`): React on top of the gateway, with Keycloak sign-in and a space per role:
  - **Candidates:** find jobs, apply, follow their applications, manage their profile
  - **Recruiters:** a drag-and-drop application pipeline, jobs, candidates, interviews and sent e-mails
  - **Administrators:** everything a recruiter has, plus deletions and live service health
- Role-based access control at the API Gateway (Keycloak JWT, `ADMIN` / `RECRUITER` / `CANDIDATE`)
- Symfony reference monolith with a server-rendered UI (public job board, candidate area, company area, admin dashboard)

---

## Technologies used

### Frontend

| Item | Technology |
|---|---|
| Single-page app | React 18, TypeScript 5, Vite 6, React Router 6; hand-written CSS with design tokens; Vitest + Testing Library ([`Frontend/README.md`](Frontend/README.md)) |
| Server-rendered UI | Symfony 6.4 + Twig (in `JobBoard_Symfony_6_4/`), plain CSS |
| API exploration | Swagger UI aggregated by the gateway (springdoc-openapi) |

### Backend

| Service | Stack |
|---|---|
| `ms-candidate`, `ms-job`, `ms-application` | Java 17, Spring Boot 3.3.5, Spring Data JPA, Bean Validation, Spring AMQP, OpenFeign, Resilience4j, springdoc-openapi |
| `api-gateway` | Spring Cloud Gateway (reactive), Spring Cloud LoadBalancer, Resilience4j circuit breaker |
| `eureka-server` | Spring Cloud Netflix Eureka |
| `config-server` | Spring Cloud Config (native backend reading `Backend/config-repo`) |
| `ms-interview` | Node.js 20, Express 4, Mongoose 8, amqplib, eureka-js-client, opossum (circuit breaker) |
| `ms-notification` | Python 3.12, FastAPI, Pydantic v2, pika (RabbitMQ), Jinja2 e-mail templates, SQLite for idempotency |
| Reference monolith | PHP 8.1+, Symfony 6.4, Doctrine ORM, Symfony Security (form login, roles, CSRF) |

### Database

| Service | Database |
|---|---|
| `ms-candidate` | MySQL 8 (`candidate_db`); H2 in-memory for local/dev |
| `ms-job` | MySQL 8 (`job_db`); H2 in-memory for local/dev |
| `ms-application` | PostgreSQL 16 (`application_db`); H2 in-memory for local/dev |
| `ms-interview` | MongoDB 7 (`interview_db`) |
| `ms-notification` | SQLite (`data/notifications.db`: processed events + audit log) |
| Symfony monolith | SQLite by default, MySQL/MariaDB optional |
| Messaging | RabbitMQ 3.13 |
| Identity (lab) | Keycloak 25 |

### DevOps

- **Docker / Docker Compose**: one image per service plus all infrastructure in [`Backend/docker-compose.yml`](Backend/docker-compose.yml)
- **CI**: GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) builds and tests the Java modules, `ms-interview`, `ms-notification` and the Symfony app on every push and pull request
- **Observability**: Spring Boot Actuator health/info endpoints, plus equivalent `/health` and `/actuator/health` endpoints on the Node and Python services

---

## Architecture

![Architecture diagram](Documentation/Diagrams/architecture.svg)

```text
                     Client (React recruiter desk, Swagger UI, Postman)
                                     │  HTTP
                                     ▼
                          ┌─────────────────────┐        ┌──────────────────┐
                          │  API Gateway :8080  │◄──────►│ Eureka :8761     │
                          │  routes · LB · CB   │        │ service registry │
                          └─────────┬───────────┘        └──────────────────┘
          ┌───────────────┬─────────┼─────────────┬──────────────────┐   ▲ register
          ▼               ▼         ▼             ▼                  ▼   │ + config
   ms-candidate      ms-job    ms-application  ms-interview   ms-notification
   :8081 MySQL    :8082 MySQL  :8083 Postgres  :8084 MongoDB  :8085 SQLite
          ▲            │  ▲          │ │ Feign (candidate, job)  ▲         ▲
          │ jobQueue   │  └──────────┘ └────────────────► ms-candidate     │
          └────────────┘                                                   │
                         ms-application, ms-interview ──► RabbitMQ topic ──┘
                                                         "jobboard.exchange"
                          Config Server :8888 ◄── Backend/config-repo/*.yml
```

### Communication flows

| Type | From → To | Mechanism |
|---|---|---|
| Synchronous | client → any service | API Gateway, `lb://` routes resolved through Eureka |
| Synchronous | `ms-application` → `ms-candidate`, `ms-job` | OpenFeign + Resilience4j circuit breaker (404 → `404`, failure → `503`) |
| Synchronous | `ms-interview` → `ms-application` | axios + opossum circuit breaker |
| Asynchronous | `ms-job` → `ms-candidate` | durable queue `jobQueue` ("new job offer" console notification, Chapitre 7) |
| Asynchronous | `ms-application` → `ms-notification` | topic `jobboard.exchange`, keys `application.created`, `application.status.changed`, published through a **transactional outbox** (retried until the broker confirms) |
| Asynchronous | `ms-interview` → `ms-notification` | topic `jobboard.exchange`, keys `interview.scheduled`, `interview.cancelled` |
| Configuration | every Spring service, `ms-interview` | Config Server (`optional:`: services still start without it) |

Each microservice owns its data; no service reads another service's database.

---

## Project structure

```text
Projet-web-4SSA8/
├── Backend/                          # ▶ the product platform: run this
│   ├── pom.xml                       #   Maven parent (6 Java modules)
│   ├── docker-compose.yml            #   infrastructure + all services
│   ├── config-repo/                  #   centralized config served by config-server
│   ├── eureka-server/                #   service discovery           :8761
│   ├── config-server/                #   Spring Cloud Config          :8888
│   ├── api-gateway/                  #   Spring Cloud Gateway         :8080
│   ├── ms-candidate/                 #   candidates + addresses       :8081
│   ├── ms-job/                       #   jobs + categories            :8082
│   ├── ms-application/               #   applications + outbox events :8083
│   ├── ms-interview/                 #   Node/Express interviews      :8084
│   ├── ms-notification/              #   FastAPI notifications        :8085
│   └── start-all.sh / start-all.bat  #   start everything locally without Docker
├── JobBoard_Symfony_6_4/             # Symfony 6.4 reference monolith (+ prosit1_livrables/)
├── BackEndRestFul_SpringBoot/        # Spring Boot REST monolith (Workshop 1, awd-monolith)
├── Frontend/                         # ▶ React recruiter desk (Vite)    :5173
├── chapitre-5-API-gateway/           # workshop: dynamic gateway, LB, Swagger, circuit breaker
├── chapitre-8-atelier-1/             # workshop: Keycloak JWT on the gateway
├── chapitre-8-atelier-2/             # workshop: Keycloak JWT on the candidate service
├── atelier-eureka-server/            # workshop: Eureka discovery (Java, Node, Python clients)
├── atelier-observabilite-actuator/   # workshop: Actuator, custom HealthIndicator
├── atelier-8-docker/                 # workshop: containerising a microservice
├── Documentation/                    # domain analysis (DDD), service decomposition, diagrams
├── Prosit2/                          # design dossier and team journal
├── docs/                             # design specs and implementation plans
├── scripts/                          # stack verification and document generators
└── .github/workflows/ci.yml          # continuous integration
```

The workshop folders (`chapitre-*`, `atelier-*`) are self-contained graded labs. They are kept as delivered and are not part of the product runtime.

---

## Installation guide

### Prerequisites

| Tool | Version | Needed for |
|---|---|---|
| JDK | 17+ | Java services |
| Maven | 3.9+ | Java build |
| Node.js | 20+ | `ms-interview`, React frontend |
| Python | 3.12+ | `ms-notification` |
| Docker Desktop | recent | databases, RabbitMQ, Keycloak, or the full stack |
| PHP + Composer | PHP 8.1+, Composer 2 (`pdo_sqlite`) | Symfony reference app (optional) |

### 1. Clone the repository

```bash
git clone https://github.com/AzizMehrez/Projet-web-4SSA8.git
cd Projet-web-4SSA8
```

### 2. Install dependencies and build

```bash
cd Backend
mvn -B package                     # builds and tests the 6 Java modules

cd ms-interview && npm ci && cd ..

cd ms-notification
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cd ..
```

### 3. Configure the environment

The defaults work out of the box for local development. Copy the examples only if you need to change them:

```bash
cp ms-interview/.env.example    ms-interview/.env
cp ms-notification/.env.example ms-notification/.env
```

See [Environment variables](#environment-variables).

### 4. Set up the databases

**Option A: zero setup.** Run the Java services with the `h2` profile (in-memory databases, step 5). Only `ms-interview` then needs MongoDB, plus RabbitMQ for the e-mails and Keycloak for sign-in:

```bash
docker compose up -d mongo-interview rabbitmq keycloak
```

**Option B: real databases.**

```bash
docker compose up -d mysql-candidate mysql-job postgres-application mongo-interview rabbitmq keycloak
```

Keycloak imports the `jobboard` realm (roles, demo accounts, frontend client) from [`Backend/keycloak/jobboard-realm.json`](Backend/keycloak/jobboard-realm.json) on its first start. Its admin console is http://localhost:8180 (`admin` / `admin`).

Schemas are created automatically on first start (`spring.jpa.hibernate.ddl-auto=update`, Mongoose models).

### 5. Start the backend

Start the services in this order, each in its own terminal (from `Backend/`):

```bash
mvn -pl eureka-server spring-boot:run
mvn -pl config-server spring-boot:run
mvn -pl ms-candidate   spring-boot:run -Dspring-boot.run.profiles=h2   # drop the profile for MySQL
mvn -pl ms-job         spring-boot:run -Dspring-boot.run.profiles=h2   # drop the profile for MySQL
mvn -pl ms-application spring-boot:run -Dspring-boot.run.profiles=h2   # drop the profile for PostgreSQL
mvn -pl api-gateway    spring-boot:run
(cd ms-interview && npm start)
(cd ms-notification && uvicorn app.main:app --port 8085)
```

Or run `./start-all.sh` (Linux/macOS) or `start-all.bat` (Windows), which do the same with the `h2` profile.

**Everything in Docker** (the Java images copy the jars, so build them first):

```bash
mvn -B -DskipTests package
docker compose up -d --build
```

Check the stack:

| URL | Expected |
|---|---|
| http://localhost:8761 | Eureka dashboard listing the services |
| http://localhost:8080/actuator/health | `{"status":"UP"}` |
| http://localhost:8080/swagger-ui.html | aggregated Swagger UI |
| http://localhost:15672 | RabbitMQ console (`guest` / `guest`) |

### 6. Start the frontend (React recruiter desk)

```bash
cd Frontend
npm install
npm run dev
```

Open http://localhost:5173. Visitors see the open jobs. Click **Sign in** and use one of the accounts below: each role lands in its own space. The dev server forwards `/api/**` to the gateway on port 8080. Details: [`Frontend/README.md`](Frontend/README.md).

#### Accounts and roles

Every demo account uses the password `password` (local use only). **Create an account** on the sign-in page always makes a candidate.

| Account | Role | Lands on | Can do |
|---|---|---|---|
| `candidate@jobboard.local` | Candidate | **Find a job** | complete their profile, apply to open jobs, follow and withdraw **their own** applications |
| `recruiter@jobboard.local` | Recruiter | **Pipeline** | post and edit jobs, add categories, manage candidates, move applications, schedule interviews, read sent e-mails |
| `admin@jobboard.local` | Administrator | **Pipeline** | everything a recruiter can do, plus deletions, test e-mails and the **System** page |

A role can't open another role's pages: the frontend shows "This page isn't for your account", and the API Gateway refuses the calls with `403` (see [Security](#security-notes)).

![Recruiter desk pipeline](Frontend/docs/screenshots/pipeline.png)

### 7. Optional: the Symfony reference app

```bash
cd JobBoard_Symfony_6_4
composer install
php bin/console doctrine:schema:create
php bin/console doctrine:fixtures:load --no-interaction
php -S 127.0.0.1:8000 -t public        # or: symfony server:start
```

Open http://127.0.0.1:8000. All demo accounts use the password `password` (local use only):

| Role | E-mail |
|---|---|
| Administrator | `admin@jobboard.local` |
| Company recruiter | `recruiter@jobboard.local` |
| Candidate | `candidate@jobboard.local` |

> The Symfony app is the **monolith baseline** with its own database. It does not call the microservices.

---

## Environment variables

Spring services read standard Spring properties, which can be overridden with environment variables (relaxed binding: `spring.datasource.url` → `SPRING_DATASOURCE_URL`).

### Java services

| Variable | Default | Used by |
|---|---|---|
| `SPRING_PROFILES_ACTIVE` | *(none)* | `h2` = in-memory DB; `docker` = standalone `ms-candidate` (H2, seeded, no Eureka/RabbitMQ); `debug` = verbose gateway logs |
| `SPRING_DATASOURCE_URL` | `jdbc:mysql://localhost:3307/candidate_db`, `…:3308/job_db`, `jdbc:postgresql://localhost:5433/application_db` | candidate, job, application |
| `SPRING_DATASOURCE_USERNAME` / `_PASSWORD` | `root`/`root` (MySQL), `app`/`app` (PostgreSQL) | candidate, job, application |
| `EUREKA_CLIENT_SERVICEURL_DEFAULTZONE` | `http://localhost:8761/eureka/` | all Spring services |
| `SPRING_CONFIG_IMPORT` | `optional:configserver:http://localhost:8888` | all Spring services |
| `SPRING_RABBITMQ_HOST` / `_PORT` | `localhost` / `5672` | candidate, job, application |
| `NOTIFICATION_URI` | `http://localhost:8085` | api-gateway (ms-notification is not in Eureka) |
| `APPLICATION_CLIENTS_CANDIDATE_URL` / `_JOB_URL` | *(empty → Eureka)* | ms-application: fixed URLs instead of discovery |
| `APPLICATION_OUTBOX_DELAY_MS` | `5000` | ms-application outbox delivery interval |

### `ms-interview` ([`.env.example`](Backend/ms-interview/.env.example))

| Variable | Default | Description |
|---|---|---|
| `PORT` | `8084` | HTTP port |
| `MONGODB_URI` | `mongodb://localhost:27017/interview_db` | MongoDB connection |
| `RABBITMQ_URL` | `amqp://guest:guest@localhost:5672` | event publishing |
| `APPLICATION_SERVICE_URL` | `http://localhost:8083` | checks that an application exists |
| `EUREKA_HOST` / `EUREKA_PORT` / `EUREKA_INSTANCE_HOST` | `localhost` / `8761` / `localhost` | registration |
| `CONFIG_SERVER_URL` | `http://localhost:8888` | optional remote config |
| `ENFORCE_RECRUITER` | `false` | `true` = schedule/cancel require `ROLE_RECRUITER` |

### `ms-notification` ([`.env.example`](Backend/ms-notification/.env.example))

| Variable | Default | Description |
|---|---|---|
| `APP_PORT` | `8085` | HTTP port |
| `RABBITMQ_HOST` / `RABBITMQ_PORT` / `RABBITMQ_USER` / `RABBITMQ_PASSWORD` | `localhost` / `5672` / `guest` / `guest` | broker |
| `RABBITMQ_EXCHANGE` | `jobboard.exchange` | topic exchange consumed |
| `RABBITMQ_CONSUMER_ENABLED` | `true` | turn consumers off for API-only runs |
| `SMTP_ENABLED` | `false` | `false` = e-mails rendered and logged, not sent |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASSWORD` | *(empty credentials)* | real SMTP delivery |
| `ALLOW_TEST_ENDPOINTS` | `true` | enables `POST /api/notifications/test` |
| `DATABASE_PATH` | `data/notifications.db` | idempotency + audit log |

### Symfony reference app

`JobBoard_Symfony_6_4/.env` holds non-secret defaults. Put overrides in `.env.local` (git-ignored).

| Variable | Default | Description |
|---|---|---|
| `APP_ENV` | `dev` | `dev`, `test` or `prod` |
| `APP_SECRET` | dev placeholder | **must** be overridden outside local development |
| `DATABASE_URL` | `sqlite:///%kernel.project_dir%/var/jobboard.db` | e.g. `mysql://root@127.0.0.1:3306/jobboard?serverVersion=mariadb-10.4.32` |

---

## Database setup

| Database | Host port | Name | Credentials (lab) | Owner |
|---|---|---|---|---|
| MySQL 8 | 3307 | `candidate_db` | `root` / `root` | ms-candidate |
| MySQL 8 | 3308 | `job_db` | `root` / `root` | ms-job |
| PostgreSQL 16 | 5433 | `application_db` | `app` / `app` | ms-application |
| MongoDB 7 | 27017 | `interview_db` | none | ms-interview |

**Schema management.** The Spring services use Hibernate `ddl-auto: update`. MongoDB collections are created by Mongoose. The Symfony app uses `doctrine:schema:create` (or `make:migration` + `doctrine:migrations:migrate` for a team workflow).

### Tables and relations

| Service | Table / collection | Key columns | Relations |
|---|---|---|---|
| ms-candidate | `candidate` | `id`, `firstname`, `lastname`, `email` (unique), `address_id` | 1–1 → `address` (cascade) |
| ms-candidate | `address` | `id`, `street`, `house_number`, `zip_code` | owned by at most one candidate |
| ms-job | `category` | `id`, `name` (unique), `description` | 1–N → `job` |
| ms-job | `job` | `id`, `name`, `description`, `available`, `date`, `category_id` | N–1 → `category` (cannot delete a category that has jobs) |
| ms-application | `applications` | `id`, `candidate_id`, `job_id`, `application_date`, `motivation`, `status`, `version` | unique (`candidate_id`, `job_id`); IDs reference other services (no FK across services) |
| ms-application | `application_outbox` | `id`, `routing_key`, `payload` | pending events, deleted once confirmed by RabbitMQ |
| ms-interview | `interviews` | `applicationId`, `slot.start`, `slot.end`, `status`, `meetingUrl`, `notes` | references an application by ID |

Application status values: `SUBMITTED`, `UNDER_REVIEW`, `SHORTLISTED`, `INTERVIEW`, `ACCEPTED`, `REJECTED`, `WITHDRAWN`.

Entity-relationship diagrams: [`Documentation/Diagrams/`](Documentation/Diagrams/).

---

## API documentation

All routes go through the gateway at `http://localhost:8080`. Interactive docs: **http://localhost:8080/swagger-ui.html** (candidate and job APIs). Postman collections for the workshop: [`chapitre-5-API-gateway/postman/`](chapitre-5-API-gateway/postman/).

Errors from the Java services follow [RFC 7807](https://www.rfc-editor.org/rfc/rfc7807) `ProblemDetail`:

```json
{ "type": "about:blank", "title": "Conflict", "status": 409,
  "detail": "Candidate already applied for this job", "instance": "/api/applications" }
```

### Authentication

Every route is called **through the gateway**, which checks the Keycloak token (OAuth2 resource server, Chapitre 8):

| Who | Allowed |
|---|---|
| Anyone | `GET /api/jobs/**`, `GET /api/categories/**`, health, Swagger |
| `CANDIDATE` | `/api/candidates/me`, `/api/applications/me/**` (their own data only) |
| `RECRUITER` | jobs and categories, candidates, applications, interviews, reading notifications |
| `ADMIN` | everything a recruiter can do, plus every `DELETE`, `POST /api/notifications/test` and the gateway actuator |

Get a token for the curl examples below (the frontend client allows the password grant for this purpose):

```bash
TOKEN=$(curl -s -d grant_type=password -d client_id=jobboard-frontend \
  -d username=recruiter@jobboard.local -d password=password \
  http://localhost:8180/realms/jobboard/protocol/openid-connect/token | jq -r .access_token)
curl -H "Authorization: Bearer $TOKEN" http://localhost:8080/api/candidates
```

Add `-H "Authorization: Bearer $TOKEN"` to each example. To try the API without Keycloak, start the gateway with `JOBBOARD_SECURITY_ENABLED=false`: every route is then open, as before.

The gateway also forwards the verified identity to the services as `X-User-Email`, `X-User-Name` and `X-User-Roles`. It removes those headers from incoming requests first, so a client can't impersonate someone else.

### Candidates (`ms-candidate`)

| Method | Path | Description |
|---|---|---|
| GET | `/api/candidates` | list candidates |
| GET | `/api/candidates/{id}` | get one (`404` if unknown) |
| POST | `/api/candidates` | create (`201`, `409` on duplicate e-mail, `400` on validation errors) |
| PUT | `/api/candidates/{id}` | update (including address) |
| DELETE | `/api/candidates/{id}` | delete (`204`) |
| PUT | `/api/candidates/{id}/address/{addressId}` | attach an existing address |
| DELETE | `/api/candidates/{id}/address` | detach the address |
| GET/POST/PUT/DELETE | `/api/addresses[/{id}]` | address CRUD |
| GET | `/api/candidates/me` | signed-in candidate's profile (`404` until created) |
| PUT | `/api/candidates/me` | create or update that profile; the e-mail always comes from the token |
| GET | `/api/candidates/by-email?email=` | lookup used by `ms-application` |

```bash
curl -X POST http://localhost:8080/api/candidates -H 'Content-Type: application/json' -d '{
  "firstname": "Sami", "lastname": "Ben Ali", "email": "sami@example.com",
  "address": { "street": "Rue de Carthage", "houseNumber": "12", "zipCode": "1000" } }'
```

```json
{ "id": 1, "firstname": "Sami", "lastname": "Ben Ali", "email": "sami@example.com",
  "address": { "id": 1, "street": "Rue de Carthage", "houseNumber": "12", "zipCode": "1000", "candidateId": 1 } }
```

### Jobs and categories (`ms-job`)

| Method | Path | Description |
|---|---|---|
| GET | `/api/jobs?available=&categoryId=` | list/filter jobs |
| GET | `/api/jobs/{id}` | get one |
| POST | `/api/jobs` | create; publishes "new job" on `jobQueue` |
| PUT | `/api/jobs/{id}` | update |
| PATCH | `/api/jobs/{id}/availability?available=false` | open/close a job |
| DELETE | `/api/jobs/{id}` | delete |
| GET/POST/PUT/DELETE | `/api/categories[/{id}]` | category CRUD (`409` when deleting a category with jobs) |
| GET | `/api/categories/{id}/jobs` | jobs of a category |

```bash
curl -X POST http://localhost:8080/api/categories -H 'Content-Type: application/json' \
  -d '{"name":"Engineering","description":"Software jobs"}'
curl -X POST http://localhost:8080/api/jobs -H 'Content-Type: application/json' \
  -d '{"name":"Backend Developer","description":"Spring Boot","available":true,"date":"2026-12-18","categoryId":1}'
```

### Applications (`ms-application`)

| Method | Path | Description |
|---|---|---|
| GET | `/api/applications?candidateId=&jobId=&page=&size=` | list/filter |
| GET | `/api/applications/{id}` | get one |
| POST | `/api/applications` | apply; checks the candidate and job exist (`404`), the job is open (`409`), no duplicate (`409`); `503` if a dependency is down |
| PUT | `/api/applications/{id}` | update motivation/date |
| PATCH | `/api/applications/{id}` | change status; emits `application.status.changed` |
| DELETE | `/api/applications/{id}` | delete |
| GET | `/api/applications/me` | signed-in candidate's applications |
| POST | `/api/applications/me` | apply as the signed-in candidate (`{jobId, motivation}`); `409` until they have a profile |
| PATCH | `/api/applications/me/{id}/withdraw` | withdraw their own application (`403` for someone else's, `409` once decided) |

```bash
curl -X POST http://localhost:8080/api/applications -H 'Content-Type: application/json' \
  -d '{"candidateId":1,"jobId":1,"motivation":"I love Spring Boot"}'
# → 201 {"id":1,"candidateId":1,"jobId":1,"applicationDate":"2026-12-18","motivation":"I love Spring Boot","status":"SUBMITTED"}

curl -X PATCH http://localhost:8080/api/applications/1 -H 'Content-Type: application/json' -d '{"status":"UNDER_REVIEW"}'
```

### Interviews (`ms-interview`)

| Method | Path | Description |
|---|---|---|
| GET | `/api/interviews?applicationId=&page=&size=` | list |
| GET | `/api/interviews/{id}` | get one |
| POST | `/api/interviews` | schedule (`applicationId`, `slot.start`, `slot.end` in ISO-8601) |
| PATCH | `/api/interviews/{id}/status` | cancel with `{"status":"CANCELLED","reason":"…"}` |
| DELETE | `/api/interviews/{id}?reason=` | cancel |

```bash
curl -X POST http://localhost:8080/api/interviews -H 'Content-Type: application/json' -d '{
  "applicationId": 1, "slot": { "start": "2027-01-10T09:00:00Z", "end": "2027-01-10T10:00:00Z" },
  "meetingUrl": "https://meet.example.com/abc" }'
```

### Notifications (`ms-notification`)

| Method | Path | Description |
|---|---|---|
| GET | `/api/notifications?limit=50` | recent notifications (audit log) |
| POST | `/api/notifications/test` | send a test notification (when `ALLOW_TEST_ENDPOINTS=true`) |
| GET | `/api/notifications/ping` | ping |
| GET | `/ms-notification/health`, `/ms-notification/health/ready` | liveness / readiness through the gateway |

### Platform

| Path | Description |
|---|---|
| `/actuator/health` (each service) | health |
| `http://localhost:8080/actuator/gateway/routes` | gateway routes |
| `/fallback/candidates` | circuit-breaker fallback: `503 {"message":"…","degraded":true}` |

---

## Features

| Feature | Where | Details |
|---|---|---|
| Candidate management | `ms-candidate` | CRUD with validation, unique e-mail, embedded or separately managed address |
| Job catalogue | `ms-job` | CRUD, filtering by availability/category, open/close, category protection |
| New-job broadcast | `ms-job` → `ms-candidate` | RabbitMQ `jobQueue`; publishing failures are logged and never break job creation |
| Applications | `ms-application` | cross-service validation with Feign, circuit breaker, retry, optimistic locking, duplicate protection |
| Reliable events | `ms-application` | transactional outbox, publisher confirms, retries until acknowledged |
| Interviews | `ms-interview` | scheduling with slot validation, cancellation, events, optional recruiter-role check |
| Notifications | `ms-notification` | topic consumers, dead-letter exchange, idempotency on `eventId`, HTML templates, simulated or real SMTP |
| API Gateway | `api-gateway` | discovery-based routing, random load balancing on `ms-candidate`, circuit breaker with `503` fallback, aggregated Swagger |
| Discovery and config | `eureka-server`, `config-server` | registration of Java and Node services, central YAML configuration |
| Sign-in and roles | Keycloak, `api-gateway` | Keycloak login and self-registration, JWT validation at the gateway, three roles with their own spaces, identity forwarded to the services, candidate self-service (`/me`) with ownership checks |
| Recruiter desk | `Frontend` | drag-and-drop pipeline with optimistic status changes, job/category/candidate CRUD, interview agenda, sent e-mails, service health and Eureka registry, demo data loader |
| Monolith UI | `JobBoard_Symfony_6_4` | public search, job details, candidate applications, company job CRUD (ownership + CSRF + validation), admin dashboard |

---

## Screenshots

| Recruiter desk: pipeline | Recruiter desk: candidates |
|---|---|
| ![Pipeline](Frontend/docs/screenshots/pipeline.png) | ![Candidates](Frontend/docs/screenshots/candidates.png) |

| Eureka registry | Service health |
|---|---|
| ![Eureka dashboard](atelier-observabilite-actuator/captures/eureka-dashboard-up.png) | ![Job service health](atelier-observabilite-actuator/captures/job-health-up.png) |

| Notification service registry | Actuator metrics |
|---|---|
| ![Notification registry](atelier-observabilite-actuator/captures/notification-registry.png) | ![HTTP request metrics](atelier-observabilite-actuator/captures/candidat-metrics-http-requests.png) |

> *Placeholders: Swagger UI (`/swagger-ui.html`) and Symfony UI screenshots are still to be captured and added under `Documentation/Diagrams/`.*

---

## Testing

| Component | Command | What it covers |
|---|---|---|
| Frontend | `cd Frontend && npm run typecheck && npm test && npm run build` | API client (errors, bearer token), roles and route guards, per-role navigation, pipeline, application tracker |
| Java services | `cd Backend && mvn verify` | MockMvc API tests on H2 for candidate, job and application (CRUD, validation, conflicts, Feign 404/503, outbox events, `/me` endpoints and ownership); gateway role rules, identity headers and fallback |
| `ms-interview` | `cd Backend/ms-interview && npm test` | routing, validation, role enforcement, error handling (no MongoDB needed) |
| `ms-notification` | `cd Backend/ms-notification && python -m pytest` | health, events, idempotency, e-mail rendering, RabbitMQ handling |
| Symfony app | `cd JobBoard_Symfony_6_4 && php vendor/bin/simple-phpunit` | login, role-based access, job ownership, CSRF, form validation (isolated SQLite DB rebuilt per run) |
| Running stack | `scripts/verify.sh` (or `scripts/verify.bat`) | builds, container readiness, Eureka registration, health endpoints |

All of these except the running-stack check run in CI on every push and pull request.

**Manual end-to-end check** through the gateway (with the stack running): create a category, a job and a candidate, then apply (see the [API examples](#api-documentation)). Then:

- `GET /api/applications?candidateId=1` returns the application;
- `GET /api/notifications` shows the "application created" e-mail, rendered by `ms-notification` from the RabbitMQ event;
- stop `ms-candidate`: `GET /api/candidates` returns the `503` fallback.

---

## Deployment

The supported deployment target is **Docker Compose** (`Backend/docker-compose.yml`), which runs the infrastructure (2× MySQL, PostgreSQL, MongoDB, RabbitMQ, Keycloak) and the eight services.

```bash
cd Backend
mvn -B -DskipTests package       # Java Dockerfiles copy target/*.jar
docker compose up -d --build
docker compose ps
```

For a shared or production environment:

1. Replace every lab credential (`root/root`, `app/app`, `guest/guest`, Keycloak `admin/admin`) with secrets injected through environment variables or a secrets manager.
2. Keep only the gateway port public; leave service and database ports on the internal network.
3. Keep `JOBBOARD_SECURITY_ENABLED=true` (the default), point `KEYCLOAK_ISSUER_URI`/`KEYCLOAK_JWK_SET_URI` at your Keycloak, turn off the password grant on the `jobboard-frontend` client, and set `ENFORCE_RECRUITER=true` on `ms-interview`.
4. Replace `ddl-auto: update` with versioned migrations (Flyway/Liquibase).
5. Set `SMTP_ENABLED=true` with real SMTP credentials and `ALLOW_TEST_ENDPOINTS=false` on `ms-notification`.
6. Push images to a registry and deploy with your orchestrator of choice (for example Kubernetes). The services are stateless apart from their databases.

The workshop [`atelier-8-docker`](atelier-8-docker/) shows running `ms-candidate` alone in a container (`docker` profile).

---

## Security notes

- Credentials in `docker-compose.yml`, `.env.example` files and Keycloak realm exports are **lab placeholders**; no real secret is committed.
- The API Gateway is an **OAuth2 resource server**. It validates the Keycloak JWT (signature, issuer, expiry), maps the realm roles to `ROLE_*` authorities and applies the role rules in [`SecurityConfig`](Backend/api-gateway/src/main/java/tn/esprit/awd/gateway/config/SecurityConfig.java). Routes not listed there are admin-only. That includes the raw discovery routes (`/ms-candidate/**`, …), which would otherwise bypass the rules.
- Candidates only reach `/me` endpoints. The services take the identity from the `X-User-Email` header that the gateway sets and strips from client requests. Ownership is checked in `ms-application`, so a candidate can only withdraw their own application.
- The services trust those headers, so they must only be reachable through the gateway. Keep their ports off the public network (see [Deployment](#deployment)).
- `ms-interview` reads roles from the `X-Roles` header or the JWT payload **without verifying the signature**. It relies on the gateway having validated the token, so never expose it directly.
- Write endpoints validate their payloads (Bean Validation, Pydantic, Symfony Validator). The Symfony app protects forms with CSRF tokens and checks job ownership.

---

## Troubleshooting

| Symptom | Fix |
|---|---|
| A service is missing in Eureka | Start Eureka first; registration takes up to ~30 s |
| Gateway returns `503` for `/api/candidates` | `ms-candidate` is down or not yet registered (circuit-breaker fallback) |
| Gateway returns `404` | The path must start with one of the `/api/...` prefixes above |
| `Connection refused` on a database | `docker compose ps`; check ports 3307 / 3308 / 5433 / 27017 |
| `ms-interview` exits at start-up | MongoDB is not reachable: check `MONGODB_URI` |
| No notifications appear | RabbitMQ is down or `RABBITMQ_HOST` is wrong; `ms-application` retries pending events automatically |
| `docker compose build` fails on `COPY target/*.jar` | Run `mvn -B -DskipTests package` first |
| Symfony: `Unable to read the ".env" file` | Pull the latest `main`: `JobBoard_Symfony_6_4/.env` is now committed |

### Known limitations

- `ms-notification` listens for `job.availability.changed`, but `ms-job` does not publish that event yet.
- Candidates see the "Interview" status of an application but not the interview slot itself; slots are visible to recruiters only.
- The Symfony reference app keeps its own accounts; it does not use Keycloak.
- Database schemas are managed by Hibernate `ddl-auto` instead of versioned migrations.

---

## Contributors

| Member | Area |
|---|---|
| Mohamed Aziz Mehrez | `ms-candidate`, integration, Docker workshop |
| Mohamed Rayen Sboui | `ms-job`, Eureka and observability workshops |
| Maryem Slatni | `ms-application` |
| Mohamed Ezzedine Zouiten | `ms-interview`, Workshop 1 monolith, Prosit 1 |
| Dhia Jbali | `ms-notification` |
| Samer Mfarrej | Platform: API Gateway, Eureka, Config Server, Keycloak |

Task tracking: [`TASKS.md`](TASKS.md) · [`TODO.md`](TODO.md) · [`Documentation/PROJECT_MANAGEMENT.md`](Documentation/PROJECT_MANAGEMENT.md)

---

## License

Academic coursework for ESPRIT, Advanced Web Development 2026–2027. No open-source license has been chosen for the repository as a whole, so all rights remain with the authors. Add a `LICENSE` file (for example MIT) if the team decides to open-source it. The Symfony reference app (`JobBoard_Symfony_6_4/`) is provided under MIT for teaching and learning use, as stated in its own README.
