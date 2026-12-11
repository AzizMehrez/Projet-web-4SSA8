# Atelier 8 — Déployer / Dockeriser un MS

**Date:** 2026-12-11  
**Status:** Approved in conversation (Approach 1 + Sections 1–3)  
**Atelier:** Dockerisation d’un microservice Spring Boot (AWD 2025/2026 UP WEB PDF)

## Goal

Deliver the graded Docker atelier against JobBoard **`Backend/ms-candidate`**: local image build/run, documented Docker Hub tag/push with placeholders, and a **standalone** container profile so KillerCoda can pull and run a single image without MySQL/Eureka/Rabbit/Config Server. Push work on branch **`atelier-8-deploy-un-ms`**.

## Approach (chosen)

**Docker profile on JobBoard `ms-candidate` + atelier README**

- Extend config with a `docker` Spring profile (H2, Eureka off, Rabbit listener off, optional config import).
- Dockerfile hard-wires that profile for atelier `docker run`.
- Leave `docker-compose.yml` default (MySQL + Eureka) unchanged.
- README covers Partie I (local) and Partie II (Hub + KillerCoda) with `<dockerhub-username>` placeholders.

## Out of scope

- Pushing a real image to Docker Hub from CI/agent (user runs `docker login` / `push` with their account)
- Changing JobBoard gateway routes or ports
- Keycloak / security changes
- Replacing compose stack with the docker profile
- Creating a separate slim `demo` app under a new workshop tree (rejected Approach 2)

## Architecture

```text
Partie I (local)
  mvn clean package  →  docker build -t ms-candidate .
  docker run -p 8083:8081 --name candidateContainer ms-candidate
  → GET http://localhost:8083/api/candidates

Partie II (Hub + KillerCoda)
  docker tag ms-candidate <dockerhub-username>/ms-candidate:v1.0
  docker push <dockerhub-username>/ms-candidate:v1.0
  KillerCoda: pull → run -d -p 8082:8081 → curl /api/candidates
```

| Mode | Profile | DB | Eureka / Config / Rabbit | Container port | Host map (atelier) |
|---|---|---|---|---|---|
| Compose / local prod | default | MySQL | on (as today) | 8081 | compose `8081:8081` |
| Atelier standalone | `docker` | H2 in-memory | off | 8081 | local `8083:8081`; KillerCoda `8082:8081` |

API paths stay JobBoard-native: **`/api/candidates`**, **`/api/candidates/{id}`** (not PDF `/candidats`).

## Components

### `application.yml` — profile `docker`

- Activated by `SPRING_PROFILES_ACTIVE=docker` (Dockerfile / optional `-e`).
- Datasource: H2 in-memory (merge/reuse existing `h2` block intent), `ddl-auto=update`.
- Eureka: disabled (`enabled=false` / no register / no fetch).
- Config: keep `optional:configserver:…` so missing config server does not fail boot.
- Rabbit: `listener.simple.auto-startup=false` (health rabbit already false).
- `server.port` remains **8081**.

### Dockerfile (`Backend/ms-candidate/Dockerfile`)

- Base image: `eclipse-temurin:17-jre-alpine` (keep current JobBoard base).
- `COPY` built jar from `target/` (artifact `ms-candidate-0.0.1-SNAPSHOT.jar`).
- `EXPOSE 8081`.
- `ENTRYPOINT` runs jar with `-Dspring.profiles.active=docker` so standalone mode cannot be forgotten.

### Seed data

- `@Profile("docker")` initializer inserts ≥1 candidate so `GET /api/candidates` returns a non-empty list after `docker run` (PDF expectation).

### Documentation

- Top-level `atelier-8-docker/README.md` with Partie I/II commands, port maps, Hub placeholders, KillerCoda `curl` examples (points at `Backend/ms-candidate` for code/Dockerfile).
- Copy of the atelier PDF into `atelier-8-docker/` for the rendu.

### Compose

- `Backend/docker-compose.yml` `ms-candidate` service unchanged (no docker profile).

## Data / request flow

1. Developer builds jar (`mvn` from `Backend/` for `ms-candidate`).
2. `docker build` packages jar; container starts with profile `docker`.
3. App boots on H2, seeds candidates, listens on 8081 inside the container.
4. Host maps 8083→8081 (local) or 8082→8081 (KillerCoda); client hits `/api/candidates`.
5. Optional: tag/push to Hub; remote machine pulls the same image and repeats step 4.

## Error handling

- Docs never embed real Hub credentials; use `<dockerhub-username>`.
- Dockerfile always sets docker profile to avoid silent hang on MySQL/Eureka when running alone.
- Existing REST error behavior unchanged (`404` for unknown id, validation errors, etc.).

## Testing / deliverables

| Deliverable | Evidence |
|---|---|
| Local image | `docker images` shows `ms-candidate` |
| Local container | `docker run -p 8083:8081` + `GET /api/candidates` → 200 + seeded JSON |
| By-id | `GET /api/candidates/{id}` → 200 for seeded id |
| Compose intact | Default profile still expects MySQL/Eureka as today |
| Hub docs | README tag/push with placeholders |
| KillerCoda docs | pull / run / curl steps documented |
| Git | Branch `atelier-8-deploy-un-ms` pushed to `origin` |

## Git plan

1. Create branch `atelier-8-deploy-un-ms` from `main`.
2. Commit: docker profile, Dockerfile, seed, README (+ PDF), this spec.
3. Push to `origin` with `-u`.

## Success criteria

- Single-container `docker run` serves candidates without MySQL, Eureka, Rabbit, or Config Server.
- Compose/default mode behavior unchanged.
- README covers Partie I and Partie II with Hub placeholders.
- Branch `atelier-8-deploy-un-ms` exists on the remote.
