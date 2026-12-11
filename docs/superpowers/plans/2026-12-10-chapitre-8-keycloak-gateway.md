# Chapitre 8 Keycloak Gateway Implementation Plan

> **For agentic workers:** Use executing-plans. Steps use checkbox syntax.

**Goal:** Add standalone `chapitre-8-atelier-1/` Keycloak-secured Gateway atelier and push branch `chapitre-8-atelier-keycloak`.

**Architecture:** Gateway :8093 as OAuth2 Resource Server; Keycloak :8089 realm JobBoardKeycloack; route `/candidats/**` to Candidat via Eureka.

**Tech Stack:** Spring Boot 3.3, Spring Cloud Gateway, Spring Security OAuth2 Resource Server, Keycloak 26, Eureka, H2 Candidat.

## Global Constraints

- Standalone folder only — do not modify JobBoard `Backend/`.
- Ports: Gateway 8093, Keycloak 8089, Candidat 8082, Eureka 8761.
- Realm name spelling: `JobBoardKeycloack` (as in PDF).
- Branch: `chapitre-8-atelier-keycloak` → `origin`.

---

### Task 1: Materialize atelier tree

- [ ] Checkout `chapitre-8-atelier-1/` from `origin/chapitre-8-atelier-1` into workspace (or recreate equivalent files).
- [ ] Copy uploaded PDF into atelier if missing.
- [ ] Fix README paths to `c:\Users\azizm\Downloads\web\chapitre-8-atelier-1`.
- [ ] Compile gateway + candidat + discovery.

### Task 2: Spec/plan + branch push

- [ ] Keep design/plan under `docs/superpowers/`.
- [ ] Create branch `chapitre-8-atelier-keycloak`, commit, `git push -u origin HEAD`.
