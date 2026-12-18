# TODO — JobBoard consolidation status

## Consolidation (2026-12-11)

- [x] Merge candidate CRUD + RabbitMQ consumer
- [x] Merge ms-application workflows + events
- [x] Adopt Node ms-interview
- [x] Merge FastAPI ms-notification
- [x] Import Eureka + Actuator ateliers
- [x] Import Prosit1 livrables
- [x] Rewrite platform README
- [ ] Optional: SPA under `Frontend/`
- [ ] Optional: enforce JWT on JobBoard Gateway (prod profile)
- [x] CI pipeline on GitHub Actions (Maven, Node, Python, Symfony)

## Final integration (2026-12-18)

- [x] Merge atelier-8-deploy-un-ms + atelier-docker-compose (Docker workshop, Compose fixes)
- [x] Record already-consolidated branches (Eureka, Actuator, Prosit1, chapitre-2, samer-mfarrej)
- [x] Symfony app installs and tests from a clean clone (.env defaults, test env)
- [x] Validate Symfony company job forms
- [x] Gateway fallback returns 503; gateway DEBUG logs behind `debug` profile
- [x] Single config source (`Backend/config-repo`)
- [x] Test suites: Java (MockMvc), ms-interview (node:test), Symfony (functional)
- [ ] Publish `job.availability.changed` from ms-job (consumer already exists in ms-notification)
- [ ] Versioned DB migrations (Flyway/Liquibase) instead of `ddl-auto: update`

## Team

| Member | Microservice |
|---|---|
| Mohamed Aziz Mehrez | `ms-candidate` |
| Mohamed Rayen Sboui | `ms-job` |
| Maryem Slatni | `ms-application` |
| Mohamed Ezzedine Zouiten | `ms-interview` |
| Dhia Jbali | `ms-notification` |
| Samer | Plateforme (Gateway, Eureka, Config, Keycloak) |

Repo: https://github.com/AzizMehrez/Projet-web-4SSA8
