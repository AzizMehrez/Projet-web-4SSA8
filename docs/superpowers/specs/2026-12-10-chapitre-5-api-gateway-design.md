# Chapitre 5 — API Gateway Design

**Date:** 2026-12-10  
**Status:** Approved in conversation (Approach 1 + Sections 1–3)  
**Atelier:** Implémentation API Gateway (AWD 2026–2027, Chapitre 5)

## Goal

Deliver the graded Chapitre 5 atelier as a standalone workshop folder, and lightly align the JobBoard platform gateway so the same concepts (dynamic Eureka routing, load balancing, OpenAPI aggregation, optional Circuit Breaker) exist in production-shaped services.

## Approach (chosen)

**Bring existing atelier + light JobBoard alignment**

- Refresh/copy the complete `chapitre-5-API-gateway/` workshop (PDF-faithful paths and ports).
- Keep JobBoard `Backend/api-gateway` routes and ports unchanged; add springdoc, DEBUG LB logs, Random LB for `ms-candidate`, Circuit Breaker + fallback, unified Swagger.

## Out of scope

- Renaming JobBoard paths to `/candidat/**` or changing JobBoard gateway port to `8085`
- Keycloak JWT enforcement on either gateway
- Full CRUD for JobBoard `ms-candidate` beyond what is needed for OpenAPI annotations / reachable docs
- Graded screenshots (user captures Swagger UI locally)

## Architecture

### A. Standalone atelier (`chapitre-5-API-gateway/`)

```text
Client / Postman / Swagger
            │
            ▼
     API Gateway :8085
      ┌─────┴─────┐
      │           │
 lb://candidat  lb://job
      │           │
 Candidat:8082  Job:8081
      └─────┬─────┘
            ▼
       Eureka :8761
```

| Service | Port | Eureka name | Path via Gateway |
|---|---|---|---|
| discovery-server | 8761 | — | — |
| candidat-ms | 8082 | `candidat` | `/candidat/**` |
| job-ms | 8081 | `job` | `/jobs/**` |
| gateway | 8085 | `gateway` | entry point |

**Partie 1:** Spring Cloud Gateway + Eureka client, `@EnableDiscoveryClient`.  
**Partie 2:** Static routing documented (Java `RouteLocator` with `http://localhost:8082` and/or properties comments); not the active runtime mode.  
**Partie 3:** Active dynamic routes with `lb://candidat` and `lb://job`; DEBUG logs; default LB = Round Robin (Q2.b); Random LB only for `candidat` via `@LoadBalancerClient` + `RandomLoadBalancer` (Q3).  
**Partie 4:** springdoc on both MS; gateway aggregates Swagger UI; Postman collection with ≥1 request per MS via Gateway.  
**Bonus:** Resilience4j CircuitBreaker on Candidat route → `forward:/fallback/candidat`.

### B. JobBoard light alignment (`Backend/`)

Keep existing routes and ports:

| Predicate | URI |
|---|---|
| `/api/candidates/**`, `/api/addresses/**` | `lb://ms-candidate` |
| `/api/jobs/**`, `/api/categories/**` | `lb://ms-job` |
| (other existing routes unchanged) | as today |

| Change | Location |
|---|---|
| `springdoc-openapi` + `@Tag` / `@Operation` | `ms-candidate`, `ms-job` |
| Aggregated Swagger UI urls | `api-gateway` |
| Gateway + LoadBalancer DEBUG logging | `api-gateway` |
| Random LB only for `ms-candidate` | `api-gateway` |
| CircuitBreaker on candidate route + `/fallback/candidates` | `api-gateway` |
| Short dual-gateway note | README / Backend docs |

JobBoard gateway remains on **port 8080**.

## Components

### Atelier gateway

- `GatewayApplication` — `@EnableDiscoveryClient` + `RouteLocator` bean (`lb://` + CircuitBreaker on Candidat)
- `CandidatLoadBalancerConfig` — `RandomLoadBalancer` (no `@Configuration` on the config class itself)
- `@LoadBalancerClient(name = "candidat", ...)` on a separate config/application marker
- `FallbackController` — `GET /fallback/candidat`
- `application.properties` — Eureka, DEBUG logs, springdoc `swagger-ui.urls`

### Atelier microservices

- `CandidatController` `@RequestMapping("/candidat")` with OpenAPI annotations
- `JobController` `@RequestMapping("/jobs")` with OpenAPI annotations
- H2/local persistence + seed data so `GET .../1` returns 200 for Postman

### JobBoard

- Add springdoc dependency to `ms-candidate` and `ms-job` if missing
- Annotate existing REST controllers (Job already has real CRUD; Candidate may still be skeleton — annotate reachable endpoints)
- Extend `api-gateway` pom: loadbalancer (if needed), circuitbreaker-reactor-resilience4j, springdoc-webflux-ui
- Add LB config + fallback controller mirroring atelier, scoped to `ms-candidate`
- Update `application.yml` for candidate CircuitBreaker + springdoc aggregation
- **OpenAPI via Gateway (explicit):** MS expose docs at `/v3/api-docs`. Controllers stay under `/candidat` or `/api/jobs`. Add **dedicated docs routes** with `RewritePath` so Swagger URLs work through the Gateway without breaking business paths:
  - Atelier: `/candidat/v3/api-docs/**` → rewrite → `/v3/api-docs/**` on `lb://candidat` (same pattern for `job`)
  - JobBoard: `/ms-candidate/v3/api-docs/**` and `/ms-job/v3/api-docs/**` (or equivalent) → rewrite → `/v3/api-docs/**`; springdoc `swagger-ui.urls` point at those Gateway paths


## Data / request flow

1. Client hits Gateway.
2. Predicate matches path → route selected.
3. `lb://` resolves via Eureka; LoadBalancer chooses instance (Round Robin default; Random for Candidat / `ms-candidate`).
4. Response returned to client.
5. If Candidat instances fail CircuitBreaker threshold → fallback JSON `{ message, degraded: true }`.

## Error handling

- MS `404` / `4xx` / `5xx` pass through when CircuitBreaker is closed.
- Fallback only when CircuitBreaker opens or call fails per Resilience4j Gateway filter rules.
- Misconfigured path/port between static examples and live services is called out in atelier README (atelier vigilance point).

## Testing / deliverables

| Deliverable | Evidence |
|---|---|
| Q2.b default algorithm | README answer: **Round Robin**; DEBUG logging enabled |
| Q3 Random on Candidat only | `RandomLoadBalancer` + `@LoadBalancerClient(name = "candidat"|"ms-candidate")` |
| Unified Swagger | Atelier: `http://localhost:8085/swagger-ui.html`; JobBoard: `http://localhost:8080/swagger-ui.html` |
| Postman | `chapitre-5-API-gateway/postman/Atelier_API_Gateway.postman_collection.json` |
| Bonus CB | Fallback endpoint + filter on Candidat route |

User captures Swagger screenshot for graded rendu.

## Git plan

1. Create branch `chapitre-5-API-gateway` from current workspace base.
2. Add `chapitre-5-API-gateway/` + JobBoard alignment + this spec.
3. Push to `origin` (`Projet-web-4SSA8`). Optionally also push to `jobboard-awd` (`JobBoard-AWD-4SSA8`).

## Success criteria

- Atelier starts in order Eureka → candidat → job → gateway and serves `GET /candidat/1` and `GET /jobs/1` via `:8085`.
- Swagger unified portal lists Candidat and Job.
- Postman collection present and documented.
- JobBoard gateway still routes `/api/jobs/**` as before, plus new docs/LB/CB behaviors.
- Branch `chapitre-5-API-gateway` pushed remotely.
