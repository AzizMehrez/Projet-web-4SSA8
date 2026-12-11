# Chapitre 8 — Atelier Keycloak Gateway Design

**Date:** 2026-12-10  
**Status:** Approved (Approach 1 — standalone atelier)  
**Atelier:** Sécurisation d’une API Gateway avec Keycloak

## Goal

Deliver the graded Chapitre 8 atelier as a standalone workshop folder: Gateway validates Keycloak JWTs before routing to Candidat MS.

## Approach (chosen)

Bring/refresh `chapitre-8-atelier-1/` (PDF-faithful ports and paths). No JobBoard `Backend/` changes.

## Out of scope

- Securing JobBoard `api-gateway` (port 8080)
- Per-microservice JWT validation beyond the Gateway
- Chapitre 8 Atelier 2 (securing Candidat MS itself)

## Architecture

```text
Client / Postman
      │  Bearer JWT (or none → 401)
      ▼
API Gateway :8093  (OAuth2 Resource Server)
      │  /candidats/** → lb://CANDIDAT-SERVICE
      ▼
Candidat-MS :8082
      ▲
Eureka :8761
Keycloak :8089  realm JobBoardKeycloack  client gateway
```

| Component | Port | Notes |
|---|---|---|
| discovery-server | 8761 | Eureka |
| candidat-ms | 8082 | `/candidats` |
| gateway | 8093 | JWT resource server |
| Keycloak | 8089 | realm `JobBoardKeycloack` |

## Components

- `SecurityConfig` — permit `/eureka/**`, else authenticated + `oauth2ResourceServer().jwt()`
- `application.properties` — `issuer-uri=http://localhost:8089/realms/JobBoardKeycloack`
- Gateway deps: webflux, security, oauth2-resource-server
- `keycloak/JobBoardKeycloack-realm.json` + docker-compose import
- Postman Client Credentials against client `gateway`

## Testing

1. Without token: `GET http://localhost:8093/candidats` → 401  
2. With token from Keycloak → 200 + candidats JSON  

## Git

Branch `chapitre-8-atelier-keycloak` → push to `origin` (Projet-web-4SSA8).
