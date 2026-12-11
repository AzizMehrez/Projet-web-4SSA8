# Atelier — Application multi-conteneurs (Docker Compose)

**Date:** 2026-12-11  
**Status:** Approved in conversation (Approach 1 + Sections 1–3)  
**Atelier:** Docker Compose multi-conteneurs (AWD 2025/2026 UP_WEB PDF)

## Goal

Deliver the graded docker-compose atelier against the JobBoard stack in `Backend/`: Hub-ready `image:` tags on built services, atelier docs for local `compose up`, Hub `build`/`push` with placeholders, and a KillerCoda compose without `build:` lines. Push on branch **`atelier-docker-compose`**.

## Approach (chosen)

**Tag JobBoard compose + atelier kit**

- Extend `Backend/docker-compose.yml` with `image: ${DOCKERHUB_USERNAME}/jobboard-<service>:1.0` beside each `build:`.
- Add `atelier-docker-compose/` (README, KillerCoda compose, PDF).
- Fix `ms-candidate` Dockerfile so compose keeps the default MySQL profile; standalone atelier uses `-e SPRING_PROFILES_ACTIVE=docker`.

## Out of scope

- Slim PDF-only service subset (eureka/candidat/job/gateway only)
- Agent performing a real Docker Hub login/push
- Full Keycloak realm export UI tutorial beyond short README pointers
- Changing JobBoard service ports or route paths

## Architecture

```text
Local (Backend/)
  DOCKERHUB_USERNAME=<you> docker compose up --build
  → Eureka :8761, Gateway :8080, MS + DBs + Keycloak :8180, …

Hub
  docker compose build && docker compose push

KillerCoda
  use atelier-docker-compose/docker-compose.killercoda.yml
  (Hub images only, no build:) → docker compose up -d
```

| Mode | Compose file | Uses `build:` | Uses Hub `image:` |
|---|---|---|---|
| Local JobBoard | `Backend/docker-compose.yml` | yes | yes (for push + naming) |
| KillerCoda | `atelier-docker-compose/docker-compose.killercoda.yml` | no | yes |

## Components

### `Backend/docker-compose.yml`

Add Hub image names for built services (variable `${DOCKERHUB_USERNAME}`):

| Service | Image |
|---|---|
| eureka-server | `${DOCKERHUB_USERNAME}/jobboard-eureka-server:1.0` |
| config-server | `${DOCKERHUB_USERNAME}/jobboard-config-server:1.0` |
| api-gateway | `${DOCKERHUB_USERNAME}/jobboard-api-gateway:1.0` |
| ms-candidate | `${DOCKERHUB_USERNAME}/jobboard-ms-candidate:1.0` |
| ms-job | `${DOCKERHUB_USERNAME}/jobboard-ms-job:1.0` |
| ms-application | `${DOCKERHUB_USERNAME}/jobboard-ms-application:1.0` |
| ms-interview | `${DOCKERHUB_USERNAME}/jobboard-ms-interview:1.0` |
| ms-notification | `${DOCKERHUB_USERNAME}/jobboard-ms-notification:1.0` |

Infra stays public: MySQL, Postgres, Mongo, RabbitMQ, Keycloak. Ports, env, `depends_on`, volumes unchanged.

### `ms-candidate` Dockerfile fix

- ENTRYPOINT runs jar **without** forced `-Dspring.profiles.active=docker`.
- Compose → default profile (MySQL + Eureka env from compose).
- Atelier 8 single-container → `docker run -e SPRING_PROFILES_ACTIVE=docker -p 8083:8081 …`
- Update `atelier-8-docker/README.md` accordingly if present on the branch.

### `atelier-docker-compose/`

- `README.md` — Etape 1–4 mapped to JobBoard URLs/ports; Hub placeholders; KillerCoda paste/`up -d`/Traffic Ports.
- `docker-compose.killercoda.yml` — same services as Backend compose, **no** `build:` keys, Hub images + public infra images.
- PDF: `Atelier-docker-compose-VF.pdf`.

## Data / request flow

1. Developer builds/runs full stack via `docker compose up --build` in `Backend/`.
2. Optional: set `DOCKERHUB_USERNAME`, `docker compose build`, `docker compose push`.
3. On KillerCoda, paste Hub-only compose, `docker compose up -d`, open Eureka via Traffic/Ports `:8761`.

## Error handling

- Missing `DOCKERHUB_USERNAME` → invalid image names; README requires exporting/replacing it before push.
- KillerCoda must not include `build:` (no local Dockerfiles).
- Compose must not activate `ms-candidate` profile `docker`.

## Testing / deliverables

| Deliverable | Evidence |
|---|---|
| Valid compose | `DOCKERHUB_USERNAME=demo docker compose -f Backend/docker-compose.yml config` |
| Hub tags present | each built service has `image:` + `build:` |
| KillerCoda file | zero `build:` lines |
| Dockerfile fix | compose uses MySQL; standalone docs use `-e SPRING_PROFILES_ACTIVE=docker` |
| Docs + PDF | under `atelier-docker-compose/` |
| Git | branch `atelier-docker-compose` pushed |

## Git plan

1. Create branch `atelier-docker-compose` from `atelier-8-deploy-un-ms` (keeps Atelier 8 work + Dockerfile history).
2. Commit: compose image tags, Dockerfile fix, atelier kit, this spec.
3. Push to `origin` with `-u`.

## Success criteria

- JobBoard compose remains the canonical multi-container definition and is Hub-pushable after setting `DOCKERHUB_USERNAME`.
- KillerCoda compose runs from Hub/public images only.
- `ms-candidate` works in both compose (MySQL) and single-container atelier (`docker` profile via env).
- Branch `atelier-docker-compose` exists on the remote.
