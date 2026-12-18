# Frontend — JobBoard

No SPA is shipped in this repository yet (Approach A consolidation).

## Consume the platform

- **API Gateway:** `http://localhost:8080`
- **Swagger UI:** `http://localhost:8080/swagger-ui.html`
- **Keycloak (lab):** `http://localhost:8180` (admin / admin — demo only)

## Reference UI

Until a SPA exists, use the Symfony reference app:

- `JobBoard_Symfony_6_4/` — the Symfony/Twig monolith baseline (own SQLite/MySQL database).
  It does **not** call the microservices; it is the starting point the platform was decomposed from.

## Future SPA

A React or Angular client should:

1. Call the Gateway only (never hit MS ports directly in production)
2. Authenticate via Keycloak (realm configured in atelier folders / Compose)
3. Cover candidates, jobs, applications, interviews, and notification preferences
