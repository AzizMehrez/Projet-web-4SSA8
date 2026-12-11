# JobBoard Branch Consolidation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Consolidate every useful remote branch into one runnable JobBoard `Backend/` platform on `main`, keeping graded ateliers as workshops and Symfony as UI reference.

**Architecture:** Tip-first from `chapitre-8-atelier-2-security`; merge candidate CRUD, ms-application, Node ms-interview, FastAPI ms-notification, Eureka/Actuator ateliers, Prosit1 docs; unify conflicts; validate; merge to `main`.

**Tech Stack:** Java 17, Spring Boot 3.3.5, Spring Cloud 2023.0.3, Node 20+, Express, MongoDB, Python FastAPI, RabbitMQ, Docker Compose, Keycloak (lab).

**Spec:** `docs/superpowers/specs/2026-12-11-jobboard-branch-consolidation-design.md`

## Global Constraints

- Approach A: product runtime is `Backend/`; keep atelier folders; no new SPA.
- Tip-first merges; unify same-file conflicts (never drop RabbitMQ when adding CRUD).
- Interview = Node rewrite; remove Java `ms-interview` from Maven reactor.
- JobBoard Gateway JWT stays off by default; Keycloak stays in Compose for ateliers/docs.
- Keep Chapitre 7 `jobQueue` Job→Candidate console flow.
- Align application/interview publishers with `ms-notification` exchange `jobboard.exchange` where possible.
- Do not commit secrets; demo Compose passwords OK if labeled.
- Commit only when a task says to commit (user approved execution of this plan).

---

### Task 1: Branch setup + commit design spec

**Files:**
- Create: `docs/superpowers/specs/2026-12-11-jobboard-branch-consolidation-design.md` (already written)
- Create: `docs/superpowers/plans/2026-12-11-jobboard-branch-consolidation.md`

**Interfaces:**
- Produces: working branch `integrate/main-consolidation` from tip

- [ ] **Step 1: Create integration branch from tip**

```bash
git checkout chapitre-8-atelier-2-security
git pull origin chapitre-8-atelier-2-security
git checkout -b integrate/main-consolidation
```

- [ ] **Step 2: Commit design + plan**

```bash
git add docs/superpowers/specs/2026-12-11-jobboard-branch-consolidation-design.md docs/superpowers/plans/2026-12-11-jobboard-branch-consolidation.md
git commit -m "$(cat <<'EOF'
docs: add JobBoard branch consolidation design and plan

EOF
)"
```

Expected: commit succeeds on `integrate/main-consolidation`.

---

### Task 2: Merge `candidate` CRUD into tip (keep RabbitMQ)

**Files:**
- Modify/Create under `Backend/ms-candidate/src/main/java/tn/esprit/awd/candidate/`: controllers, DTOs, entities, services, mapper, exceptions from `origin/candidate`
- Keep: `config/RabbitMQConfig.java`, `consumer/JobConsumer.java`
- Replace placeholder `CandidateController` ping with full CRUD
- Modify: OpenAPI `@Tag`/`@Operation` may be re-added on new controllers after merge

**Interfaces:**
- Consumes: tip RabbitMQ consumer + `origin/candidate` CRUD tree
- Produces: REST `/api/candidates/**`, `/api/addresses/**` + `jobQueue` listener

- [ ] **Step 1: Merge candidate branch**

```bash
git merge origin/candidate -m "merge: candidate CRUD into consolidation branch"
```

If conflicts on `CandidateController.java` / `CandidateService.java` / entity / pom / yml: keep CRUD implementations from `candidate` **and** keep RabbitMQ config/consumer/deps from tip.

- [ ] **Step 2: Verify RabbitMQ files still exist**

```bash
test -f Backend/ms-candidate/src/main/java/tn/esprit/awd/candidate/config/RabbitMQConfig.java
test -f Backend/ms-candidate/src/main/java/tn/esprit/awd/candidate/consumer/JobConsumer.java
```

- [ ] **Step 3: Ensure springdoc annotations on Candidate/Address controllers**

Add `@Tag` and basic `@Operation` if lost during merge so Gateway swagger still lists Candidate.

- [ ] **Step 4: Compile ms-candidate**

```bash
cd Backend && mvn -pl ms-candidate -am -DskipTests package
```

Expected: BUILD SUCCESS.

- [ ] **Step 5: Commit if merge left uncommitted conflict resolutions**

```bash
git add Backend/ms-candidate
git commit -m "fix(candidate): unify CRUD with RabbitMQ consumer after merge"
```

(Skip if merge commit already clean.)

---

### Task 3: Merge `ms-application` workflows

**Files:**
- Replace placeholder under `Backend/ms-application/` with tree from `origin/ms-application`
- Especially: `ApplicationsController`, `ApplicationService`, `ApplicationEvents`, Feign `CandidateClient`/`JobClient`, entities, yml RabbitMQ

**Interfaces:**
- Consumes: candidate/job APIs via Feign; RabbitMQ exchange `jobboard.exchange`
- Produces: `/api/applications` CRUD + status + outbox events (`application.created`, `application.status.changed`)

- [ ] **Step 1: Merge**

```bash
git merge origin/ms-application -m "merge: ms-application workflows and events"
```

Resolve conflicts favoring feature branch business logic; keep tip Compose/README improvements if any.

- [ ] **Step 2: Remove leftover placeholder controller if both exist**

Delete `ApplicationController` mapped to `/api/placeholder` if `ApplicationsController` is present.

- [ ] **Step 3: Compile**

```bash
cd Backend && mvn -pl ms-application -am -DskipTests package
```

Expected: BUILD SUCCESS.

- [ ] **Step 4: Commit conflict resolutions if needed**

```bash
git commit -m "fix(application): resolve merge and drop placeholder controller"
```

---

### Task 4: Adopt Node `ms-interview`

**Files:**
- Replace `Backend/ms-interview/` Java tree with Node tree from `origin/ms-interview`
- Modify: `Backend/pom.xml` — remove `<module>ms-interview</module>`
- Modify: `Backend/docker-compose.yml`, `start-all.sh`, `start-all.bat`, config-repo interview yml as on branch
- Modify: Gateway routes already `/api/interviews/**` — verify base path in Node `app.js` is `/api/interviews`

**Interfaces:**
- Produces: Express service port 8084, Eureka registration, interview CRUD/cancel, RabbitMQ publish for schedule/cancel

- [ ] **Step 1: Merge interview branch**

```bash
git merge origin/ms-interview -m "merge: Node ms-interview service"
```

- [ ] **Step 2: Confirm parent POM no longer lists Java interview module**

`Backend/pom.xml` modules must be: eureka-server, config-server, api-gateway, ms-candidate, ms-job, ms-application only.

- [ ] **Step 3: Verify Node package**

```bash
cd Backend/ms-interview && npm ci
```

Expected: install OK (Node >= 20).

- [ ] **Step 4: Commit resolutions if needed**

```bash
git commit -m "fix(interview): finalize Node cutover and POM reactor"
```

---

### Task 5: Merge full `ms-notification`

**Files:**
- Replace `Backend/ms-notification/` with `origin/feature/ms-notification` tree
- Keep/adapt Dockerfile for Compose
- Ensure `.env.example` present; do not commit real SMTP secrets

**Interfaces:**
- Consumes: `jobboard.exchange` routing keys for application/interview/job events
- Produces: `/actuator/health`, `/api/notifications/**`, email templates (lab)

- [ ] **Step 1: Merge**

```bash
git merge origin/feature/ms-notification -m "merge: ms-notification FastAPI consumer stack"
```

- [ ] **Step 2: Align Dockerfile CMD with `app.main:app` and port 8085**

Ensure Compose `ms-notification` still builds and exposes 8085.

- [ ] **Step 3: Commit if needed**

```bash
git commit -m "fix(notification): integrate FastAPI stack with Compose"
```

---

### Task 6: Add Eureka + Observability ateliers; light Actuator on JobBoard

**Files:**
- Add folders from `origin/atelier-eureka-server` and `origin/atelier-observabilite-actuator`
- Modify JobBoard Java MS `pom.xml` / `application.yml` to expose `management.endpoints.web.exposure.include=health,info` if missing

**Interfaces:**
- Produces: workshop folders + healthier JobBoard actuators

- [ ] **Step 1: Checkout atelier trees onto branch**

```bash
git checkout origin/atelier-eureka-server -- atelier-eureka-server
git checkout origin/atelier-observabilite-actuator -- atelier-observabilite-actuator
```

- [ ] **Step 2: Ensure actuator deps/exposure on candidate, job, application, gateway, eureka as needed**

- [ ] **Step 3: Commit**

```bash
git add atelier-eureka-server atelier-observabilite-actuator Backend
git commit -m "feat(ateliers): add Eureka and Actuator workshops; expose health endpoints"
```

---

### Task 7: Prosit1 livrables + discard Samer duplicate roots

**Files:**
- Add `JobBoard_Symfony_6_4/prosit1_livrables/` from `origin/chapitre1-Prosit1_JobBoard`
- Do **not** checkout Samer root `api-gateway/` / `eureka-server/` / root `docker-compose.yml`

- [ ] **Step 1: Import Prosit1 files**

```bash
git checkout origin/chapitre1-Prosit1_JobBoard -- JobBoard_Symfony_6_4/prosit1_livrables
```

- [ ] **Step 2: Commit**

```bash
git add JobBoard_Symfony_6_4/prosit1_livrables
git commit -m "docs(prosit1): add analysis report and presentation livrables"
```

---

### Task 8: Gateway swagger + cleanup placeholders + .gitignore

**Files:**
- Modify: `Backend/api-gateway/src/main/resources/application.yml` — add Application swagger URL if springdoc on ms-application
- Delete leftover `/api/placeholder` controllers/clients where superseded
- Modify: root `.gitignore` for `__pycache__/`, `.env`, `node_modules/`, `target/`
- Update: `Frontend/README.md` to point at Gateway

- [ ] **Step 1: Grep and remove dead placeholder endpoints in services that now have real APIs**

```bash
rg "api/placeholder" Backend -g '*.java'
```

Remove or replace with real health if unused.

- [ ] **Step 2: Update Frontend README**

State SPA is future; consume `http://localhost:8080`; Keycloak `8180`.

- [ ] **Step 3: Commit**

```bash
git add Backend Frontend .gitignore
git commit -m "chore: remove placeholders, tighten gitignore, clarify Frontend status"
```

---

### Task 9: Rewrite root README + Backend README

**Files:**
- Modify: `README.md`, `Backend/README.md`
- Update: `TODO.md` / `TASKS.md` to reflect consolidation status (optional short note)

**Interfaces:**
- Produces: install/run/API/troubleshooting docs matching Approach A

- [ ] **Step 1: Rewrite README sections**

Must include: overview, architecture, stack, features, structure, requirements, env, DB, run, build, test, deploy, API, troubleshooting, workshops list, contributors, license.

- [ ] **Step 2: Commit**

```bash
git add README.md Backend/README.md TODO.md TASKS.md
git commit -m "docs: rewrite README for consolidated JobBoard platform"
```

---

### Task 10: Build and smoke validation

**Files:** none required unless fixes

- [ ] **Step 1: Maven package**

```bash
cd Backend && mvn -q -DskipTests package
```

Expected: BUILD SUCCESS.

- [ ] **Step 2: Start infra**

```bash
cd Backend && docker compose up -d mysql-candidate mysql-job postgres-application mongo-interview rabbitmq
```

- [ ] **Step 3: Smoke compile-level + fix any runtime blockers found**

Start eureka, then services with H2 profiles where DBs flaky; verify at least:
- Gateway config loads
- Candidate/Job controllers present
- Notification app imports
- Interview `package.json` scripts valid

- [ ] **Step 4: Commit any fixes**

```bash
git commit -m "fix: resolve consolidation build and runtime smoke issues"
```

---

### Task 11: Merge into `main`

**Files:** none (git only)

- [ ] **Step 1: Merge consolidation into main**

```bash
git checkout main
git pull origin main
git merge integrate/main-consolidation -m "merge: consolidate all branch features into main"
```

Resolve any README-only conflicts preferring consolidation README.

- [ ] **Step 2: Verify status clean**

```bash
git status
```

- [ ] **Step 3: Push main (only if user previously asked for full finish including remote — this plan includes push to complete Phase 15)**

```bash
git push origin main
```

---

### Task 12: Final report

- [ ] **Step 1: Produce Phase 15 status table and branch inventory summary in the chat response**

Use ✅ Completed / Fully Integrated / Build Successful / etc. per user brief.
