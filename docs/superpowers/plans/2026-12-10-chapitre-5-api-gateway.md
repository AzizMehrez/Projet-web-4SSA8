# Chapitre 5 API Gateway Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a PDF-faithful standalone Chapitre 5 atelier plus light JobBoard gateway alignment (OpenAPI aggregate, Random LB on candidate, Circuit Breaker), then push branch `chapitre-5-API-gateway`.

**Architecture:** Copy/fix the workshop under `chapitre-5-API-gateway/` (Eureka + candidat + job + gateway on atelier ports). Keep JobBoard routes/ports; add springdoc, DEBUG LB logs, Random LB for `ms-candidate`, CB fallback, docs rewrite routes.

**Tech Stack:** Java 17, Spring Boot 3.3.5, Spring Cloud 2023.0.3, Spring Cloud Gateway, Eureka, springdoc-openapi 2.5.0, Resilience4j, H2 (atelier MS).

## Global Constraints

- Atelier gateway port **8085**; JobBoard gateway stays **8080**
- Atelier paths `/candidat/**` and `/jobs/**`; JobBoard keeps `/api/...`
- Random LB only for `candidat` / `ms-candidate`
- Do not enable Keycloak on these changes
- Branch name: `chapitre-5-API-gateway`
- Push to `origin` (`Projet-web-4SSA8`)

---

## File structure

### Atelier (create under `chapitre-5-API-gateway/`)

| Path | Responsibility |
|---|---|
| `discovery-server/` | Eureka server :8761 |
| `candidat-ms/` | Candidat CRUD demo + springdoc :8082 |
| `job-ms/` | Job CRUD demo + springdoc :8081 |
| `gateway/` | Dynamic routes, Random LB, CB, aggregated Swagger :8085 |
| `postman/Atelier_API_Gateway.postman_collection.json` | Graded Postman export |
| `README.md` | Start order + Q2.b / Q3 answers |

### JobBoard (modify)

| Path | Responsibility |
|---|---|
| `Backend/api-gateway/pom.xml` | CB + springdoc-webflux + loadbalancer deps |
| `Backend/api-gateway/.../application.yml` | DEBUG logs, CB filter, docs routes, springdoc urls |
| `Backend/api-gateway/.../FallbackController.java` | `/fallback/candidates` |
| `Backend/api-gateway/.../config/*LoadBalancer*.java` | Random LB for `ms-candidate` |
| `Backend/ms-candidate/pom.xml` + controller | springdoc + `/api/candidates` annotations |
| `Backend/ms-job/pom.xml` + Job/Category controllers | springdoc annotations |
| `README.md` | Dual-gateway note |

---

### Task 1: Branch + import atelier tree

**Files:**
- Create: entire `chapitre-5-API-gateway/**` from `origin/chapitre-5-API-gateway`
- Create/keep: `docs/superpowers/specs/2026-12-10-chapitre-5-api-gateway-design.md`
- Create/keep: `docs/superpowers/plans/2026-12-10-chapitre-5-api-gateway.md`

**Interfaces:**
- Produces: compilable atelier Maven modules on disk

- [ ] **Step 1: Create branch**

```powershell
git checkout -b chapitre-5-API-gateway
```

If branch exists locally/remotely with unrelated history, use a fresh branch from current HEAD with that name after deleting local only if safe; otherwise `git checkout -B chapitre-5-API-gateway` from current JobBoard HEAD.

- [ ] **Step 2: Extract atelier folder from origin**

```powershell
git checkout origin/chapitre-5-API-gateway -- chapitre-5-API-gateway
```

If that fails (unrelated histories / path missing on merge), use:

```powershell
git archive origin/chapitre-5-API-gateway chapitre-5-API-gateway | tar -x
```

On Windows without tar from git archive, use:

```powershell
git show origin/chapitre-5-API-gateway:chapitre-5-API-gateway/README.md
# then checkout each path, or: git sparse / temporary worktree clone of that tree
```

Preferred robust approach:

```powershell
git fetch origin chapitre-5-API-gateway
New-Item -ItemType Directory -Force chapitre-5-API-gateway | Out-Null
git checkout origin/chapitre-5-API-gateway -- chapitre-5-API-gateway
```

- [ ] **Step 3: Fix README paths** for this workspace (`c:\Users\azizm\Downloads\web\chapitre-5-API-gateway\...`) instead of ShopyTn OneDrive paths.

- [ ] **Step 4: Verify tree**

```powershell
Get-ChildItem -Recurse chapitre-5-API-gateway -Name | Select-Object -First 40
```

Expected: `discovery-server`, `candidat-ms`, `job-ms`, `gateway`, `postman`, `README.md`.

---

### Task 2: Fix atelier OpenAPI docs routes + CircuitBreaker wiring

**Files:**
- Modify: `chapitre-5-API-gateway/gateway/src/main/java/com/esprit/microservice/gateway/GatewayApplication.java`
- Modify: `chapitre-5-API-gateway/gateway/src/main/resources/application.properties`
- Modify: `chapitre-5-API-gateway/README.md` (document docs URLs)

**Interfaces:**
- Consumes: existing `lb://candidat` / `lb://job` services exposing `/v3/api-docs`
- Produces: Gateway routes that rewrite `/candidat/v3/api-docs/**` → `/v3/api-docs/**` (and same for job)

- [ ] **Step 1: Update `GatewayApplication` routes**

```java
@Bean
public RouteLocator gatewayRoutes(RouteLocatorBuilder builder) {
    return builder.routes()
            .route("CandidatDocs", r -> r.path("/candidat/v3/api-docs/**")
                    .filters(f -> f.rewritePath("/candidat/(?<path>.*)", "/${path}"))
                    .uri("lb://candidat"))
            .route("JobDocs", r -> r.path("/jobs/v3/api-docs/**")
                    .filters(f -> f.rewritePath("/jobs/(?<path>.*)", "/${path}"))
                    .uri("lb://job"))
            .route("Candidat", r -> r.path("/candidat/**")
                    .filters(f -> f.circuitBreaker(c -> c
                            .setName("candidatCB")
                            .setFallbackUri("forward:/fallback/candidat")))
                    .uri("lb://candidat"))
            .route("Job", r -> r.path("/jobs/**")
                    .uri("lb://job"))
            .build();
}
```

Docs routes must be registered **before** the broader `/candidat/**` and `/jobs/**` predicates (order in `RouteLocator` builder is significant).

- [ ] **Step 2: Confirm springdoc urls in properties**

```properties
springdoc.swagger-ui.urls[0].name=Candidat
springdoc.swagger-ui.urls[0].url=/candidat/v3/api-docs
springdoc.swagger-ui.urls[1].name=Job
springdoc.swagger-ui.urls[1].url=/jobs/v3/api-docs
springdoc.swagger-ui.path=/swagger-ui.html
```

- [ ] **Step 3: Compile gateway**

```powershell
cd chapitre-5-API-gateway/gateway; mvn -q -DskipTests package
```

Expected: `BUILD SUCCESS`.

---

### Task 3: JobBoard api-gateway — deps, LB, fallback, routes

**Files:**
- Modify: `Backend/api-gateway/pom.xml`
- Create: `Backend/api-gateway/src/main/java/tn/esprit/awd/gateway/controller/FallbackController.java`
- Create: `Backend/api-gateway/src/main/java/tn/esprit/awd/gateway/config/MsCandidateLoadBalancerConfig.java`
- Create: `Backend/api-gateway/src/main/java/tn/esprit/awd/gateway/config/LoadBalancerClientConfig.java`
- Modify: `Backend/api-gateway/src/main/resources/application.yml`

**Interfaces:**
- Produces: `ReactorLoadBalancer<ServiceInstance>` Random for service id `ms-candidate`
- Produces: `GET /fallback/candidates` → `{ message, degraded: true }`

- [ ] **Step 1: Add dependencies to `Backend/api-gateway/pom.xml`**

```xml
<dependency>
  <groupId>org.springframework.cloud</groupId>
  <artifactId>spring-cloud-starter-loadbalancer</artifactId>
</dependency>
<dependency>
  <groupId>org.springframework.cloud</groupId>
  <artifactId>spring-cloud-starter-circuitbreaker-reactor-resilience4j</artifactId>
</dependency>
<dependency>
  <groupId>org.springdoc</groupId>
  <artifactId>springdoc-openapi-starter-webflux-ui</artifactId>
  <version>2.5.0</version>
</dependency>
```

- [ ] **Step 2: Create Random LB config (no `@Configuration` on this class)**

```java
package tn.esprit.awd.gateway.config;

import org.springframework.cloud.client.ServiceInstance;
import org.springframework.cloud.loadbalancer.core.RandomLoadBalancer;
import org.springframework.cloud.loadbalancer.core.ReactorLoadBalancer;
import org.springframework.cloud.loadbalancer.core.ServiceInstanceListSupplier;
import org.springframework.cloud.loadbalancer.support.LoadBalancerClientFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.core.env.Environment;

public class MsCandidateLoadBalancerConfig {
    @Bean
    public ReactorLoadBalancer<ServiceInstance> randomLoadBalancer(
            Environment environment,
            LoadBalancerClientFactory factory) {
        String name = environment.getProperty(LoadBalancerClientFactory.PROPERTY_NAME);
        return new RandomLoadBalancer(
                factory.getLazyProvider(name, ServiceInstanceListSupplier.class),
                name);
    }
}
```

```java
package tn.esprit.awd.gateway.config;

import org.springframework.cloud.loadbalancer.annotation.LoadBalancerClient;
import org.springframework.context.annotation.Configuration;

@Configuration
@LoadBalancerClient(name = "ms-candidate", configuration = MsCandidateLoadBalancerConfig.class)
public class LoadBalancerClientConfig {
}
```

- [ ] **Step 3: Create fallback controller**

```java
package tn.esprit.awd.gateway.controller;

import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Mono;

@RestController
public class FallbackController {
    @GetMapping("/fallback/candidates")
    public Mono<ResponseEntity<Map<String, Object>>> candidatesFallback() {
        return Mono.just(ResponseEntity.ok(Map.of(
                "message", "Service Candidate temporairement indisponible",
                "degraded", true)));
    }
}
```

- [ ] **Step 4: Update `application.yml` routes**

Keep existing business predicates. Change `ms-candidate` route to include CircuitBreaker filter. Add docs rewrite routes and logging + springdoc:

```yaml
spring:
  cloud:
    gateway:
      routes:
        - id: ms-candidate-docs
          uri: lb://ms-candidate
          predicates:
            - Path=/ms-candidate/v3/api-docs/**
          filters:
            - RewritePath=/ms-candidate/(?<path>.*), /$\{path}
        - id: ms-job-docs
          uri: lb://ms-job
          predicates:
            - Path=/ms-job/v3/api-docs/**
          filters:
            - RewritePath=/ms-job/(?<path>.*), /$\{path}
        - id: ms-candidate
          uri: lb://ms-candidate
          predicates:
            - Path=/api/candidates/**,/api/addresses/**
          filters:
            - name: CircuitBreaker
              args:
                name: candidateCB
                fallbackUri: forward:/fallback/candidates
        # ... keep ms-job, ms-application, ms-interview, ms-notification routes unchanged ...
springdoc:
  swagger-ui:
    path: /swagger-ui.html
    urls:
      - name: Candidate
        url: /ms-candidate/v3/api-docs
      - name: Job
        url: /ms-job/v3/api-docs
logging:
  level:
    org.springframework.cloud.gateway: DEBUG
    reactor.netty.http.client: DEBUG
    org.springframework.cloud.loadbalancer: DEBUG
```

Preserve `spring.config.import`, Eureka, actuator, notification routes from the current file.

- [ ] **Step 5: Compile api-gateway**

```powershell
cd Backend; mvn -q -pl api-gateway -am -DskipTests package
```

Expected: `BUILD SUCCESS`.

---

### Task 4: JobBoard springdoc on ms-candidate + ms-job

**Files:**
- Modify: `Backend/ms-candidate/pom.xml`
- Modify: `Backend/ms-job/pom.xml`
- Modify: `Backend/ms-candidate/.../CandidateController.java` — map to `/api/candidates`, add OpenAPI annotations
- Modify: `Backend/ms-job/.../JobController.java` and `CategoryController.java` — add `@Tag` / `@Operation` / `@ApiResponse`
- Modify (optional properties): `Backend/ms-candidate/src/main/resources/application.yml` (or properties) and ms-job equivalents for `springdoc.api-docs.path=/v3/api-docs` if not default

**Interfaces:**
- Produces: Candidate ping at `GET /api/candidates/ping` (gateway-reachable)
- Produces: Annotated Job/Category APIs for Swagger

- [ ] **Step 1: Add springdoc to both poms**

```xml
<dependency>
  <groupId>org.springdoc</groupId>
  <artifactId>springdoc-openapi-starter-webmvc-ui</artifactId>
  <version>2.5.0</version>
</dependency>
```

- [ ] **Step 2: Update CandidateController**

```java
@RestController
@RequestMapping("/api/candidates")
@Tag(name = "Candidate", description = "Gestion des candidats")
public class CandidateController {
    @Operation(summary = "Ping candidate service")
    @ApiResponse(responseCode = "200", description = "Service up")
    @GetMapping("/ping")
    public Map<String, String> ping() {
        return Map.of("status", "ok", "service", "candidate");
    }
}
```

- [ ] **Step 3: Annotate JobController + CategoryController** with `@Tag`, `@Operation`, and key `@ApiResponse` on get-by-id (404/200).

- [ ] **Step 4: Compile**

```powershell
cd Backend; mvn -q -pl ms-candidate,ms-job,api-gateway -am -DskipTests package
```

Expected: `BUILD SUCCESS`.

---

### Task 5: Docs note + verify atelier modules compile

**Files:**
- Modify: `README.md` (short Chapitre 5 / dual-gateway subsection under API Documentation or Roadmap)
- Modify: `chapitre-5-API-gateway/README.md` if still needed

- [ ] **Step 1: Add README note** pointing to `chapitre-5-API-gateway/` (atelier :8085) vs JobBoard `api-gateway` (:8080) with Swagger URLs.

- [ ] **Step 2: Compile all atelier modules**

```powershell
cd chapitre-5-API-gateway/discovery-server; mvn -q -DskipTests package
cd ../candidat-ms; mvn -q -DskipTests package
cd ../job-ms; mvn -q -DskipTests package
cd ../gateway; mvn -q -DskipTests package
```

Expected: all `BUILD SUCCESS`.

---

### Task 6: Commit and push

**Files:** all changes from Tasks 1–5

- [ ] **Step 1: Status / diff review**

```powershell
git status -sb
git diff --stat
```

- [ ] **Step 2: Stage and commit** (user requested push on this branch)

```powershell
git add chapitre-5-API-gateway docs/superpowers Backend/api-gateway Backend/ms-candidate Backend/ms-job README.md
git commit -m "$(@'
feat(gateway): complete Chapitre 5 API Gateway atelier and JobBoard alignment

'@)"
```

- [ ] **Step 3: Push**

```powershell
git push -u origin HEAD
```

Also push to `jobboard-awd` if that remote should receive the same branch:

```powershell
git push -u jobboard-awd HEAD
```

---

## Spec coverage checklist

| Spec item | Task |
|---|---|
| Standalone atelier tree | Task 1 |
| Dynamic lb:// + DEBUG logs + Q2.b/Q3 docs | Tasks 1–2 (existing + README) |
| Docs RewritePath for Swagger aggregate | Task 2 |
| Postman collection | Task 1 (imported) |
| Circuit Breaker atelier | Task 1–2 |
| JobBoard springdoc MS | Task 4 |
| JobBoard Random LB + CB + aggregate Swagger | Task 3 |
| README dual-gateway | Task 5 |
| Branch push | Task 6 |
