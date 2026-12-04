# Chapitre 8 — Atelier 2 : Sécurisation du microservice Candidat avec Keycloak

Secure **Candidat-MS** itself as an **OAuth2 Resource Server**. Access is authorized by **client roles** (`admin` / `user`) assigned in Keycloak.

## Objectives

- Integrate Keycloak (OpenID Connect / OAuth2) into the microservice
- Require a JWT for business endpoints
- Authorize methods by roles (`admin`, `user`)

## Keycloak setup (atelier)

| Item | Value |
|---|---|
| Realm | `Job_Board_Realm` |
| Client | `candidat-service` |
| Client secret (dev) | `candidat-secret-change-me` |
| Client roles | `admin`, `user` |
| User **ahmed** | role `admin` / password `ahmed` |
| User **amine** | role `user` / password `amine` |

Client flags (as in the lab):

- **Direct Access Grants** ON — password grant for Postman
- **Standard flow** ON — authorization code for web/SPA
- **Service accounts** ON — client credentials (optional)

## Projects

| Component | Port | Role |
|---|---|---|
| discovery-server | 8761 | Eureka |
| candidat-ms | 8082 | Secured `/candidats` API |
| Keycloak | 8089 | Realm `Job_Board_Realm` |

## 1. Start Keycloak

```powershell
cd C:\Users\azizm\OneDrive\Desktop\ShopyTn\chapitre-8-atelier-2
docker compose up -d
```

Admin console: http://localhost:8089 — `admin` / `admin`

## 2. Start services (PowerShell)

```powershell
cd C:\Users\azizm\OneDrive\Desktop\ShopyTn\chapitre-8-atelier-2\discovery-server
mvn spring-boot:run

# other terminal
cd C:\Users\azizm\OneDrive\Desktop\ShopyTn\chapitre-8-atelier-2\candidat-ms
mvn spring-boot:run
```

## 3. Test without token → 401

```http
GET http://localhost:8082/candidats
```

`/actuator/health` remains public.

## 4. Get token (Postman — Password grant)

Authorization → OAuth 2.0:

| Field | Value |
|---|---|
| Grant type | Password Credentials (Resource Owner Password) |
| Access Token URL | `http://localhost:8089/realms/Job_Board_Realm/protocol/openid-connect/token` |
| Client ID | `candidat-service` |
| Client Secret | `candidat-secret-change-me` |
| Username | `ahmed` (admin) or `amine` (user) |
| Password | `ahmed` or `amine` |
| Client Authentication | Send as Basic Auth header |

OpenID config:

http://localhost:8089/realms/Job_Board_Realm/.well-known/openid-configuration

### PowerShell token example (ahmed = admin)

```powershell
$body = @{
  grant_type    = "password"
  client_id     = "candidat-service"
  client_secret = "candidat-secret-change-me"
  username      = "ahmed"
  password      = "ahmed"
}
$token = (Invoke-RestMethod -Method Post `
  -Uri "http://localhost:8089/realms/Job_Board_Realm/protocol/openid-connect/token" `
  -Body $body -ContentType "application/x-www-form-urlencoded").access_token

Invoke-RestMethod -Uri "http://localhost:8082/candidats" -Headers @{ Authorization = "Bearer $token" }
```

## 5. Expected authorization

| Endpoint | `amine` (user) | `ahmed` (admin) |
|---|---|---|
| `GET /candidats` | 200 | 200 |
| `POST /candidats` | 403 | 201 |
| `DELETE /candidats/{id}` | 403 | 204 |

## Security code (atelier)

`SecurityConfig` with `@EnableMethodSecurity` + JWT resource server:

- `/actuator/**` → permitAll
- other requests → authenticated JWT
- client roles from `resource_access.candidat-service.roles` mapped to `ROLE_admin` / `ROLE_user`

`application.properties`:

```properties
spring.security.oauth2.resourceserver.jwt.issuer-uri=http://localhost:8089/realms/Job_Board_Realm
```

## Folder structure

```text
chapitre-8-atelier-2/
├── discovery-server/
├── candidat-ms/
│   └── .../SecurityConfig.java
├── keycloak/Job_Board_Realm-realm.json
├── docker-compose.yml
└── README.md
```
