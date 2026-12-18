# Atelier 8 Deploy MS Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make JobBoard `ms-candidate` runnable as a single Docker container (H2, no Eureka/Rabbit/Config) with atelier README + PDF, on branch `atelier-8-deploy-un-ms`.

**Architecture:** Add Spring profile `docker` for standalone boot; Dockerfile forces that profile; seed candidates under `@Profile("docker")`; document Partie I/II under `atelier-8-docker/`. Compose stays on default MySQL profile.

**Tech Stack:** Spring Boot 3 / Java 17, H2, Docker (`eclipse-temurin:17-jre-alpine`), Maven multi-module under `Backend/`

## Global Constraints

- API paths remain `/api/candidates` and `/api/candidates/{id}`
- Container listens on **8081**; local map `8083:8081`; KillerCoda map `8082:8081`
- Hub tags use `<dockerhub-username>/ms-candidate:v1.0` placeholders only
- Do not change `Backend/docker-compose.yml` ms-candidate defaults
- Branch name: `atelier-8-deploy-un-ms`

## File map

| File | Responsibility |
|---|---|
| `Backend/ms-candidate/src/main/resources/application.yml` | Add `docker` profile (H2, Eureka off, exclude Rabbit auto-config) |
| `Backend/ms-candidate/src/main/java/.../config/RabbitMQConfig.java` | `@Profile("!docker")` |
| `Backend/ms-candidate/src/main/java/.../consumer/JobConsumer.java` | `@Profile("!docker")` |
| `Backend/ms-candidate/src/main/java/.../config/DockerDataInitializer.java` | Seed ≥1 candidate when profile `docker` |
| `Backend/ms-candidate/Dockerfile` | ENTRYPOINT with `-Dspring.profiles.active=docker` |
| `atelier-8-docker/README.md` | Partie I/II commands |
| `atelier-8-docker/Atelier_-_Dockerisation_d_un_MS.pdf` | PDF copy for rendu |

---

### Task 1: Docker Spring profile + Rabbit gating

**Files:**
- Modify: `Backend/ms-candidate/src/main/resources/application.yml`
- Modify: `Backend/ms-candidate/src/main/java/tn/esprit/awd/candidate/config/RabbitMQConfig.java`
- Modify: `Backend/ms-candidate/src/main/java/tn/esprit/awd/candidate/consumer/JobConsumer.java`

**Interfaces:**
- Produces: profile name `docker` that boots without MySQL/Eureka/Rabbit

- [ ] **Step 1: Replace trailing `h2` document with a full `docker` profile**

Keep default MySQL block. Replace or extend the existing `h2` profile section so `docker` includes H2 + isolation:

```yaml
---
spring:
  config:
    activate:
      on-profile: docker
  autoconfigure:
    exclude:
      - org.springframework.boot.autoconfigure.amqp.RabbitAutoConfiguration
  datasource:
    url: jdbc:h2:mem:candidate_db;MODE=MySQL;DB_CLOSE_DELAY=-1
    username: sa
    password:
    driver-class-name: org.h2.Driver
  h2:
    console:
      enabled: true
  jpa:
    hibernate:
      ddl-auto: update
    database-platform: org.hibernate.dialect.H2Dialect
  rabbitmq:
    listener:
      simple:
        auto-startup: false

eureka:
  client:
    enabled: false
    register-with-eureka: false
    fetch-registry: false
```

Keep existing `h2` profile as-is if still useful for local tests, or merge into `docker` only — prefer **keep `h2` + add `docker`** so nothing else breaks.

- [ ] **Step 2: Gate Rabbit beans**

Add `@Profile("!docker")` to `RabbitMQConfig` and `JobConsumer` class declarations.

- [ ] **Step 3: Commit**

```bash
git add Backend/ms-candidate/src/main/resources/application.yml Backend/ms-candidate/src/main/java/tn/esprit/awd/candidate/config/RabbitMQConfig.java Backend/ms-candidate/src/main/java/tn/esprit/awd/candidate/consumer/JobConsumer.java
git commit -m "feat(ms-candidate): add docker profile for standalone container boot"
```

---

### Task 2: Seed data + Dockerfile

**Files:**
- Create: `Backend/ms-candidate/src/main/java/tn/esprit/awd/candidate/config/DockerDataInitializer.java`
- Modify: `Backend/ms-candidate/Dockerfile`

**Interfaces:**
- Consumes: `CandidateRepository`, `Candidate` entity constructors
- Produces: non-empty `GET /api/candidates` under profile `docker`

- [ ] **Step 1: Add initializer**

```java
package tn.esprit.awd.candidate.config;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import tn.esprit.awd.candidate.entity.Address;
import tn.esprit.awd.candidate.entity.Candidate;
import tn.esprit.awd.candidate.repository.CandidateRepository;

@Configuration
@Profile("docker")
public class DockerDataInitializer {

    @Bean
    CommandLineRunner seedCandidates(CandidateRepository repository) {
        return args -> {
            if (repository.count() > 0) {
                return;
            }
            Candidate sami = new Candidate("Sami", "Ben Ali", "sami@example.com");
            sami.setAddress(new Address("Rue de la République", "12", "1000"));
            repository.save(sami);

            Candidate amira = new Candidate("Amira", "Trabelsi", "amira@example.com");
            amira.setAddress(new Address("Avenue Habib Bourguiba", "45", "1002"));
            repository.save(amira);
        };
    }
}
```

- [ ] **Step 2: Update Dockerfile**

```dockerfile
FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
COPY target/ms-candidate-0.0.1-SNAPSHOT.jar app.jar
EXPOSE 8081
ENTRYPOINT ["java","-Dspring.profiles.active=docker","-jar","/app/app.jar"]
```

- [ ] **Step 3: Build jar**

Run from `Backend/`:
`mvn -pl ms-candidate -am clean package -DskipTests`
Expected: `BUILD SUCCESS` and jar at `ms-candidate/target/ms-candidate-0.0.1-SNAPSHOT.jar`

- [ ] **Step 4: Commit**

```bash
git add Backend/ms-candidate/src/main/java/tn/esprit/awd/candidate/config/DockerDataInitializer.java Backend/ms-candidate/Dockerfile
git commit -m "feat(ms-candidate): seed docker profile and force it in Dockerfile"
```

---

### Task 3: Atelier docs + PDF

**Files:**
- Create: `atelier-8-docker/README.md`
- Create: `atelier-8-docker/Atelier_-_Dockerisation_d_un_MS.pdf` (copy from attachments)

**Interfaces:**
- Consumes: image name `ms-candidate`, ports 8083/8082→8081, path `/api/candidates`

- [ ] **Step 1: Write README** covering Partie I (`mvn`, `docker build`, `docker run -p 8083:8081 --name candidateContainer ms-candidate`) and Partie II (tag/push placeholders, KillerCoda pull/run/curl).

- [ ] **Step 2: Copy PDF into `atelier-8-docker/`**

- [ ] **Step 3: Commit**

```bash
git add atelier-8-docker/
git commit -m "docs(atelier-8): add Docker MS workshop README and PDF"
```

---

### Task 4: Verify + push branch

**Files:** none (verification)

- [ ] **Step 1: Docker build** in `Backend/ms-candidate`: `docker build -t ms-candidate .`
- [ ] **Step 2: Run** `docker run -d -p 8083:8081 --name candidateContainer ms-candidate`
- [ ] **Step 3: Curl** `http://localhost:8083/api/candidates` → 200 + JSON array with seeded rows
- [ ] **Step 4: Stop/remove test container**
- [ ] **Step 5: Push** `git push -u origin atelier-8-deploy-un-ms`

---

## Spec coverage

| Spec item | Task |
|---|---|
| docker profile H2 / Eureka off / Rabbit off | 1 |
| Dockerfile hard-wires profile | 2 |
| Seed data | 2 |
| atelier-8-docker README + PDF | 3 |
| Compose unchanged | (no task — intentional) |
| Branch push | 4 |
