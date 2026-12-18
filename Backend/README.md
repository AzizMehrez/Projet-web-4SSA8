# Backend — JobBoard microservices

Java 17 / Spring Boot 3.3 / Spring Cloud 2023.0, plus Node `ms-interview` and Python `ms-notification`.

| Module | Port | Role |
|---|---|---|
| eureka-server | 8761 | Service discovery |
| config-server | 8888 | Centralized config (native `config-repo`) |
| api-gateway | 8080 | Spring Cloud Gateway (LB, CircuitBreaker on candidates, Swagger) |
| ms-candidate | 8081 | Candidates + addresses (MySQL) + `jobQueue` consumer |
| ms-job | 8082 | Jobs + categories (MySQL) + `jobQueue` publisher |
| ms-application | 8083 | Applications (PostgreSQL) + Feign + `jobboard.exchange` events |
| ms-interview | 8084 | Interviews (Node/Express + MongoDB) |
| ms-notification | 8085 | Notifications (FastAPI + RabbitMQ consumers) |

## Messaging

| Flow | Queue / exchange | Notes |
|---|---|---|
| Job created → Candidate | durable queue `jobQueue` | Chapitre 7 console notification |
| Application / Interview lifecycle → Notification | topic `jobboard.exchange` | Consumed by `ms-notification` |

## Build and test

```bash
mvn verify                          # build + tests of the 6 Java modules
(cd ms-interview && npm ci && npm test)
(cd ms-notification && pip install -r requirements.txt && python -m pytest)
```

The Java Dockerfiles copy `target/*.jar`, so run `mvn -DskipTests package` before `docker compose build`.

`ms-interview` is **not** a Maven module (Node). `ms-notification` is Python.

## Infra (Docker)

```bash
docker compose up -d mysql-candidate mysql-job postgres-application mongo-interview rabbitmq keycloak
```

Lab passwords in `docker-compose.yml` are **demo only**.

## Local start (without full Compose apps)

```bash
# terminals
mvn -pl eureka-server spring-boot:run
mvn -pl config-server spring-boot:run
mvn -pl ms-candidate spring-boot:run -Dspring-boot.run.profiles=h2
mvn -pl ms-job spring-boot:run -Dspring-boot.run.profiles=h2
mvn -pl ms-application spring-boot:run -Dspring-boot.run.profiles=h2
mvn -pl api-gateway spring-boot:run

# Node interview (Mongo required unless you stub)
cd ms-interview && npm ci && npm start

# Python notification
cd ms-notification && pip install -r requirements.txt && uvicorn app.main:app --port 8085
```

Or use `./start-all.sh` / `start-all.bat` after infra is up.

## Gateway routes

| Path | Service |
|---|---|
| `/api/candidates/**`, `/api/addresses/**` | ms-candidate (+ CB fallback, `503` when down) |
| `/api/jobs/**`, `/api/categories/**` | ms-job |
| `/api/applications/**` | ms-application |
| `/api/interviews/**` | ms-interview |
| `/api/notifications/**` | ms-notification |
| `/swagger-ui.html` | Aggregated OpenAPI |

## Security

Keycloak is available on `:8180` for labs. Graded JWT enforcement lives in `chapitre-8-atelier-*`. JobBoard Gateway JWT is **optional** (off by default for local CRUD demos).
