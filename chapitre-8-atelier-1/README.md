# Chapitre 8 — Atelier 1 : Sécurisation de l’API Gateway avec Keycloak

Secure access to microservices through an **API Gateway** acting as an **OAuth2 Resource Server**, validating JWT tokens issued by **Keycloak**.

## Architecture

```text
Client / Postman
      │  Bearer JWT
      ▼
API Gateway (:8093)  ── validates JWT via Keycloak issuer
      │  lb://CANDIDAT-SERVICE
      ▼
Candidat-MS (:8082)
      ▲
Eureka (:8761)
Keycloak (:8089)  realm JobBoardKeycloack  client gateway
```

## Projects

| Component | Port | Role |
|---|---|---|
| discovery-server | 8761 | Eureka registry |
| candidat-ms | 8082 | Business API `/candidats` |
| gateway | 8093 | Spring Cloud Gateway + JWT security |
| Keycloak | 8089 | Identity provider (realm `JobBoardKeycloack`) |

## 1. Start Keycloak

```powershell
cd C:\Users\azizm\Downloads\web\chapitre-8-atelier-1
docker compose up -d
```

- Admin console: http://localhost:8089 — `admin` / `admin`
- Realm imported: **JobBoardKeycloack**
- Client: **gateway**
- Client secret (dev): `gateway-secret-change-me`

### Manual Keycloak steps (if import fails)

1. Create realm `JobBoardKeycloack`
2. Create client `gateway`
   - Client authentication: **ON**
   - Service accounts: **ON** (for Client Credentials)
   - Root / Home / Admin URL: `http://localhost:8093`
3. Copy **Client secret** from Credentials tab

## 2. Start microservices (order)

Open **3 PowerShell terminals** (use `;` not `&&`):

```powershell
# 1) Eureka
cd C:\Users\azizm\Downloads\web\chapitre-8-atelier-1\discovery-server
mvn spring-boot:run

# 2) Candidat
cd C:\Users\azizm\Downloads\web\chapitre-8-atelier-1\candidat-ms
mvn spring-boot:run

# 3) Gateway
cd C:\Users\azizm\Downloads\web\chapitre-8-atelier-1\gateway
mvn spring-boot:run
```

Verify Eureka: http://localhost:8761 — `GATEWAY` and `CANDIDAT-SERVICE` should appear.

## 3. Test without token (must fail)

```http
GET http://localhost:8093/candidats
```

Expected: **401 Unauthorized**

## 4. Get Access Token (Postman — OAuth 2.0)

Authorization → OAuth 2.0 → Configure New Token:

| Field | Value |
|---|---|
| Token Name | KeycloakToken |
| Grant type | Client Credentials |
| Access Token URL | `http://localhost:8089/realms/JobBoardKeycloack/protocol/openid-connect/token` |
| Client ID | `gateway` |
| Client Secret | `gateway-secret-change-me` |
| Client Authentication | Send as Basic Auth header |
| Scope | *(empty)* |

Click **Get New Access Token** → Use Token.

OpenID config (to copy token_endpoint from Keycloak UI):

http://localhost:8089/realms/JobBoardKeycloack/.well-known/openid-configuration

## 5. Test with token (must succeed)

```http
GET http://localhost:8093/candidats
Authorization: Bearer <access_token>
```

Expected: **200** with seeded candidats JSON.

### Curl example

```powershell
# Get token
$body = @{ grant_type = "client_credentials"; client_id = "gateway"; client_secret = "gateway-secret-change-me" }
$tokenResponse = Invoke-RestMethod -Method Post -Uri "http://localhost:8089/realms/JobBoardKeycloack/protocol/openid-connect/token" -Body $body -ContentType "application/x-www-form-urlencoded"
$token = $tokenResponse.access_token

# Call gateway
Invoke-RestMethod -Uri "http://localhost:8093/candidats" -Headers @{ Authorization = "Bearer $token" }
```

## Gateway security (atelier code)

PDF lists `spring-boot-starter-security-oauth2-resource-server` (Spring Boot 4 naming). This atelier uses Spring Boot **3.3**, so the managed artifact is `spring-boot-starter-oauth2-resource-server` (same resource-server role).

`SecurityConfig` — WebFlux security, Eureka paths open, everything else requires JWT:

```java
@Configuration
@EnableWebFluxSecurity
public class SecurityConfig {
    @Bean
    public SecurityWebFilterChain securityWebFilterChain(ServerHttpSecurity serverHttpSecurity) {
        return serverHttpSecurity.csrf(ServerHttpSecurity.CsrfSpec::disable)
                .authorizeExchange(exchange -> exchange.pathMatchers("/eureka/**")
                        .permitAll()
                        .anyExchange().authenticated())
                .oauth2ResourceServer(oauth -> oauth.jwt(Customizer.withDefaults()))
                .build();
    }
}
```

`application.properties`:

```properties
spring.security.oauth2.resourceserver.jwt.issuer-uri=http://localhost:8089/realms/JobBoardKeycloack
```

## Folder structure

```text
chapitre-8-atelier-1/
├── discovery-server/
├── candidat-ms/
├── gateway/
│   └── .../config/SecurityConfig.java
├── keycloak/JobBoardKeycloack-realm.json
├── docker-compose.yml
└── README.md
```
