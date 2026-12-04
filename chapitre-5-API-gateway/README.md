# Chapitre 5 — Atelier API Gateway

Workshop: **Implémentation API Gateway** (gestion des accès et exposition des services).

## Architecture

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

## Projects

| Service | Port | Eureka name | Path via Gateway |
|---|---|---|---|
| discovery-server | 8761 | — | — |
| candidat-ms | 8082 | `candidat` | `/candidat/**` |
| job-ms | 8081 | `job` | `/jobs/**` |
| gateway | 8085 | `gateway` | entry point |

## Start order (PowerShell)

```powershell
cd C:\Users\azizm\OneDrive\Desktop\ShopyTn\chapitre-5-API-gateway\discovery-server
mvn spring-boot:run

cd C:\Users\azizm\OneDrive\Desktop\ShopyTn\chapitre-5-API-gateway\candidat-ms
mvn spring-boot:run

cd C:\Users\azizm\OneDrive\Desktop\ShopyTn\chapitre-5-API-gateway\job-ms
mvn spring-boot:run

cd C:\Users\azizm\OneDrive\Desktop\ShopyTn\chapitre-5-API-gateway\gateway
mvn spring-boot:run
```

Eureka UI: http://localhost:8761

## Partie 2 — Static routing

Direct URI without Eureka:

```java
.route("Candidat", r -> r.path("/candidat/**").uri("http://localhost:8082"))
```

or in `application.properties`:

```properties
spring.cloud.gateway.routes[0].id=CANDIDAT
spring.cloud.gateway.routes[0].uri=http://localhost:8082
spring.cloud.gateway.routes[0].predicates[0]=Path=/candidat/**
```

## Partie 3 — Dynamic routing + Eureka

Active config uses `lb://candidat` and `lb://job` in `GatewayApplication`.

### Question 2.b — Default load-balancing algorithm

**Answer:** Spring Cloud LoadBalancer default is **Round Robin** (`RoundRobinLoadBalancer`).

With DEBUG logs enabled, repeated calls show instances selected in rotation when several instances of the same service are registered.

### Question 3 — Random only for Candidat

Implemented with:

```java
@LoadBalancerClient(name = "candidat", configuration = CandidatLoadBalancerConfig.class)
```

and `RandomLoadBalancer` in `CandidatLoadBalancerConfig`.

Job keeps the default Round Robin.

## Partie 4 — OpenAPI / Swagger + Postman

| URL | Description |
|---|---|
| http://localhost:8082/swagger-ui.html | Candidat Swagger |
| http://localhost:8081/swagger-ui.html | Job Swagger |
| http://localhost:8085/swagger-ui.html | **Unified portal via Gateway** |

Postman collection (deliverable):

`postman/Atelier_API_Gateway.postman_collection.json`

Test examples:

- `GET http://localhost:8085/candidat/1`
- `GET http://localhost:8085/jobs/1`

## Bonus — Circuit Breaker

Candidat route uses Resilience4j CircuitBreaker with fallback:

`GET /fallback/candidat` → `{ "message": "Service Candidat temporairement indisponible", "degraded": true }`

Stop Candidat-MS and call `/candidat/1` several times to observe fallback.

## Folder structure

```text
chapitre-5-API-gateway/
├── discovery-server/
├── candidat-ms/
├── job-ms/
├── gateway/
├── postman/Atelier_API_Gateway.postman_collection.json
└── README.md
```
