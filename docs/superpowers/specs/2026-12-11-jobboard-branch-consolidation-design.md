# JobBoard — Full Branch Consolidation Design

**Date:** 2026-12-11  
**Status:** Approved in conversation (Approach A + Design §§1–2)  
**Repository:** https://github.com/AzizMehrez/Projet-web-4SSA8.git  
**Target branch:** `main`

## Goal

Transform the repository into **one fully working JobBoard application** by consolidating every useful remote branch into `main`, with `Backend/` as the production-shaped runnable platform, graded ateliers kept as side workshops, and Symfony kept as the reference UI (no new SPA in this pass).

## Chosen product shape (Approach A)

| Layer | Decision |
|---|---|
| Product runtime | `Backend/` (Eureka, Config, Gateway, 5 MS, Compose) |
| Graded workshops | Keep `chapitre-5-API-gateway/`, `chapitre-8-atelier-1/`, `chapitre-8-atelier-2/`, `atelier-eureka-server/`, `atelier-observabilite-actuator/` |
| Reference monoliths | Keep `JobBoard_Symfony_6_4/`, `BackEndRestFul_SpringBoot/` |
| Frontend SPA | **Out of scope** — update `Frontend/README` only; Symfony remains UI reference |
| Duplicate roots | Discard Samer root-level `api-gateway/` + `eureka-server/` (already covered under `Backend/`) |

## Merge strategy

**Tip-first + selective merges (Approach 1)**

1. Base work from current tip: `chapitre-8-atelier-2-security` (Gateway alignment, RabbitMQ Job→Candidate, Keycloak ateliers).
2. Merge/cherry-pick missing feature branches in order below.
3. Resolve same-file conflicts by **unifying** features (never pick one side wholesale).
4. Merge the completed tip into `main`.
5. Push `main` when validation passes.

### Branch disposition

| Branch | Feature | Disposition |
|---|---|---|
| `chapitre-8-atelier-2-security` | Tip: ateliers + Gateway/RabbitMQ | **Base** |
| `chapitre-8-atelier-keycloak` | Gateway Keycloak atelier | Already ancestor of tip — keep |
| `chapitre-7-RabbitMQ` | Job→Candidate messaging | Already ancestor of tip — keep |
| `chapitre-5-API-gateway` | Gateway atelier + JobBoard LB/CB/swagger | Already ancestor of tip — keep |
| `full-crud-for-a-job-fully-crud` / `jobbb` | ms-job CRUD + Symfony company jobs UI | Already on tip — keep |
| `candidate` | Candidate + Address full CRUD | **Merge** into tip; unify with RabbitMQ consumer |
| `ms-application` | Apply workflow, Feign, events | **Merge** |
| `ms-interview` | Node/Express + Mongo interview service | **Merge** (replace Java placeholder) |
| `feature/ms-notification` | FastAPI consumer + email templates | **Merge** (replace skeleton) |
| `atelier-eureka-server` | Eureka graded atelier | **Add** as workshop folder |
| `atelier-observabilite-actuator` | Actuator graded atelier | **Add** as workshop folder; light Actuator on JobBoard Java MS if missing |
| `chapitre1-Prosit1_JobBoard` | Prosit1 livrables + README content | **Merge** livrables; reconcile README (do not wipe tip structure) |
| `chapitre-2-Workshop1_API_REST_JobBoard_Ezzeddine` | Unrelated / no merge base | Inspect; import only if content is JobBoard-relevant and non-duplicate |
| `feature/samer-mfarrej` | Root Eureka/Gateway scaffold | **Discard roots**; concepts already in `Backend/` |
| `main` | Behind tip; README-heavy | **Receive** consolidated tip |
| Deleted remotes (`job`, `chapitre-8-atelier-1/2` as branches) | Superseded | Ignore; folders on tip already present |

## Target architecture

```text
Client / Symfony / Postman / Swagger
            │
            ▼
     API Gateway :8080
      (Eureka lb:// + CB on candidates)
            │
   ┌────────┼────────┬────────────┬──────────────┐
   ▼        ▼        ▼            ▼              ▼
ms-candidate  ms-job  ms-application  ms-interview  ms-notification
 :8081 MySQL  :8082   :8083 Postgres  :8084 Mongo   :8085 FastAPI
              MySQL
            │
            ▼
   Eureka :8761 · Config :8888 · RabbitMQ :5672 · Keycloak :8180
```

### Service ownership after consolidation

| Service | Port | Persistence | Source of truth | Required end state |
|---|---|---|---|---|
| eureka-server | 8761 | — | Tip `Backend/` | Startable discovery |
| config-server | 8888 | native config-repo | Tip | Optional import works |
| api-gateway | 8080 | — | Tip + route completeness | Routes for all MS; swagger for Candidate/Job (+ Application if springdoc added); CB fallback for candidates |
| ms-candidate | 8081 | MySQL / H2 profile | Tip RabbitMQ + **`candidate` CRUD** | Full Candidate/Address REST; `jobQueue` consumer; no placeholder ping-only API |
| ms-job | 8082 | MySQL / H2 profile | Tip | Full Job/Category CRUD; publish to `jobQueue` on create |
| ms-application | 8083 | PostgreSQL / H2 profile | **`ms-application` branch** | Create/list/get/update/status; Feign to candidate + job; domain events |
| ms-interview | 8084 | MongoDB | **`ms-interview` branch (Node)** | Express API under `/api/interviews`; Eureka registration; remove Java module from Maven reactor |
| ms-notification | 8085 | event-driven | **`feature/ms-notification`** | Health + notification APIs; RabbitMQ consumers; email templates (lab mode OK) |

## API contract (via Gateway)

| Predicate | Upstream |
|---|---|
| `/api/candidates/**`, `/api/addresses/**` | `lb://ms-candidate` (+ CircuitBreaker → `/fallback/candidates`) |
| `/api/jobs/**`, `/api/categories/**` | `lb://ms-job` |
| `/api/applications/**` | `lb://ms-application` |
| `/api/interviews/**` | `lb://ms-interview` |
| `/api/notifications/**` | `ms-notification` (static URI OK if not on Eureka) |
| Docs rewrite paths | `/ms-candidate/v3/api-docs/**`, `/ms-job/v3/api-docs/**` |

Remove `/api/placeholder` controllers once real endpoints exist for that service.

## Messaging contract

| Publisher | Queue / event | Consumer |
|---|---|---|
| `ms-job` (on job create) | durable `jobQueue` message `Nouvelle offre disponible : <name>` | `ms-candidate` console (Chapitre 7) |
| `ms-application` lifecycle | queues/events expected by notification branch (e.g. application created / status changed) | `ms-notification` |
| `ms-interview` schedule/cancel | interview scheduled / cancelled events | `ms-notification` |

Unify queue **names** during merge: either adapt publishers to the notification consumer contract or adapt the consumer to existing publisher names. Document the final mapping in README. Prefer one shared documented contract over dual incompatible naming.

## Security

| Concern | Decision |
|---|---|
| Keycloak in Compose | Keep (`8180`, admin/admin lab defaults labeled as demo) |
| Graded JWT ateliers | Remain in `chapitre-8-atelier-1/` and `chapitre-8-atelier-2/` |
| JobBoard Gateway JWT | **Not forced** for default local CRUD demos; document optional profile / future enablement |
| Secrets | `.env.example` only; no production secrets in git |
| Input validation | Bean Validation / FastAPI schemas on write endpoints from merged branches |

## Data & DevOps

- Keep database-per-service Compose services: `mysql-candidate`, `mysql-job`, `postgres-application`, `mongo-interview`, `rabbitmq`, `keycloak`.
- Preserve H2 / `nodb` profiles for offline Java MS where already useful.
- Update `Backend/pom.xml`: remove `ms-interview` from `<modules>` after Node cutover.
- Update `start-all.sh` / `start-all.bat` for Node interview + Python notification.
- Clean `.gitignore` (`__pycache__`, IDE, local env files).
- Provide root + `Backend/README` with one clear install/run path.

## Integration sequence (implementation order)

1. Create working branch from tip (e.g. `integrate/main-consolidation`) or work on tip then merge to `main`.
2. Merge `candidate` → unify CRUD + RabbitMQ.
3. Merge `ms-application` → replace placeholder.
4. Merge `ms-interview` → Node service; POM/Compose/scripts.
5. Merge `feature/ms-notification` → full FastAPI stack; align queues.
6. Add `atelier-eureka-server` + `atelier-observabilite-actuator` folders; optional Actuator exposure on JobBoard Java MS.
7. Merge Prosit1 livrables; rewrite README for consolidated platform.
8. Fix compile/runtime issues; smoke-test; merge into `main`.

## Validation gate (Definition of Done)

Must all pass before declaring production-ready for this pass:

1. `mvn -q -DskipTests package` succeeds for the Java reactor (without Node interview).
2. Infra via Compose starts (at least DBs + RabbitMQ + Keycloak as needed).
3. Services start with documented commands (Maven / Node / uvicorn or Compose).
4. Smoke checks:
   - Gateway routes respond for candidate, job, application, interview, notification health/ping or CRUD.
   - Create job → `ms-candidate` consumes `jobQueue` (console evidence).
   - Create candidate + address; create application against valid refs.
5. Atelier workshop folders still present and mentioned in README.
6. No unresolved merge conflicts on `main`.
7. README covers overview, architecture, stack, install, env, run, API, troubleshooting.

## Explicit non-goals (this pass)

- Building a new React/Angular SPA under `Frontend/`.
- Deleting graded atelier directories.
- Rewriting the Symfony monolith into the microservices UI.
- Forcing Keycloak JWT on every JobBoard Backend route by default.
- Perfect production hardening (TLS, managed secrets, HA) beyond lab-ready Compose.

## Success criteria summary

- All useful branch features exist on `main` inside one coherent `Backend/` platform.
- No placeholder-only MS for candidate, job, application, interview, or notification.
- Workshops remain runnable as separate pedagogical trees.
- Build + documented runtime smoke succeed.
- Professional README reflects the consolidated system.

## Spec self-review notes

- Placeholders: none intentional; SPA deferred by Approach A.
- Consistency: tip-first merge matches Approach A and keeps ateliers.
- Scope: large but bounded by non-goals; executable as one consolidation plan with sequenced merges.
- Ambiguity resolved: interview = Node rewrite; notification = FastAPI full branch; JWT default = off for JobBoard product routes.
