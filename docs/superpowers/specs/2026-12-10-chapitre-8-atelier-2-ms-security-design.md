# Chapitre 8 — Atelier 2 : Sécurisation MS Candidat (Keycloak)

**Date:** 2026-12-10  
**Status:** Approved (Approach A — standalone atelier)  
**Atelier:** Sécurisation d’un microservice avec Keycloak

## Goal

Deliver a standalone workshop where **Candidat-MS** is an OAuth2 Resource Server validating JWTs from Keycloak, with method/role authorization (`admin` / `user`).

## Out of scope

- JobBoard `Backend/ms-candidate` changes
- Gateway JWT layer (Atelier 1)

## Architecture

```text
Postman (password grant)
      │  Bearer JWT
      ▼
Candidat-MS :8082  (SecurityConfig + roles)
      ▲
Eureka :8761
Keycloak :8089  realm Job_Board_Realm  client candidat-service
```

| Item | Value |
|---|---|
| Realm | `Job_Board_Realm` |
| Client | `candidat-service` |
| Roles | `admin`, `user` |
| ahmed | admin / password `ahmed` |
| amine | user / password `amine` |

## Git

Branch `chapitre-8-atelier-2-security` → `origin` (Projet-web-4SSA8).
