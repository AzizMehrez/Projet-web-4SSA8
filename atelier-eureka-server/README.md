# Atelier — Implémentation « Eureka server »

Architecture Web Distribuée — ESPRIT 2026-2027.

## Équipe

| Membre | Microservice |
|---|---|
| Mohamed Aziz Mehrez | Candidat |
| Mohamed Rayen Sboui | Job |
| Maryem Slatni | Candidature |
| Mohamed Ezzedine Zouiten | Meeting (Node.js) |
| Dhia Jbali | Notification (Python) |
| Samer Mfarrej | Eureka Server |

## Architecture

Tous les microservices s'enregistrent auprès du même serveur Eureka. Les services se retrouvent ensuite par leur nom, sans adresse écrite en dur.

| Microservice | Technologie | Port | Nom dans Eureka | Dossier |
|---|---|---|---|---|
| Eureka Server | Spring Boot | 8761 | – | `eureka-server/` |
| Candidat | Spring Boot + H2 | 8081 | CANDIDAT | `candidat-ms/` |
| Job | Spring Boot + MySQL | 8082 | JOB | `job-ms/` |
| Candidature | Spring Boot + MySQL | 8085 | CANDIDATURE | `candidature-ms/` |
| Meeting | Node.js / Express | 8083 | MEETING | `meeting-ms/` |
| Notification | Python / FastAPI | 8084 | NOTIFICATION | `notification-ms/` |

Versions utilisées : Spring Boot 3.3.5, Spring Cloud 2023.0.3 et Java 17.

## Partie 1 : serveur Eureka

- Dépendance : `spring-cloud-starter-netflix-eureka-server`.
- `@EnableEurekaServer` sur `EurekaApplication`.
- `application.properties` :

```properties
spring.application.name=eureka
server.port=8761
eureka.client.register-with-eureka=false
eureka.client.fetch-registry=false
```

## Partie 2 : clients Spring Boot (Candidat, Job, Candidature)

- Dépendance : `spring-cloud-starter-netflix-eureka-client` (avec le BOM Spring Cloud).
- `@EnableDiscoveryClient` sur la classe principale.
- Configuration (exemple pour Candidat) :

```properties
spring.application.name=candidat
server.port=8081
eureka.client.service-url.defaultZone=http://localhost:8761/eureka
eureka.client.register-with-eureka=true
eureka.client.fetch-registry=true
eureka.instance.prefer-ip-address=true
```

Job et Candidature utilisent MySQL avec `createDatabaseIfNotExist=true`. Les bases `job_db` et `candidature_db` sont donc créées automatiquement (identifiants XAMPP/WAMP : `root`, sans mot de passe).

Pour lancer une deuxième instance de Candidat :

```bash
mvn spring-boot:run -Dspring-boot.run.arguments=--server.port=8091
```

## Partie 3 : clients Node.js et Python

### Meeting (Node.js / Express + `eureka-js-client`)

- Il s'enregistre sous le nom `MEETING` au démarrage (`client.start()` dans `app.listen`).
- Il se désinscrit sur `SIGINT` ou `SIGTERM` (`client.stop()`).
- Le port est lu depuis `PORT`, ce qui permet de lancer plusieurs instances :

```bash
cd meeting-ms
npm install
PORT=8083 npm start      # PowerShell : $env:PORT=8083; npm start
PORT=8093 npm start      # deuxième instance
```

### Notification (Python / FastAPI + `py-eureka-client`)

- L'enregistrement sous le nom `NOTIFICATION` se fait dans l'événement `lifespan` de FastAPI (`init_async`), et l'arrêt du client se fait à la fermeture (`stop_async`).
- Le port vient de la variable d'environnement `PORT` (8084 par défaut), et le serveur Eureka est `http://localhost:8761/eureka`.

```bash
cd notification-ms
pip install -r requirements.txt
PORT=8084 python main.py
```

## Ordre de démarrage

1. MySQL (XAMPP ou WAMP)
2. `eureka-server` : `mvn spring-boot:run`
3. `candidat-ms`, `job-ms`, `candidature-ms` : `mvn spring-boot:run`
4. `meeting-ms` (deux instances, sur 8083 et 8093) et `notification-ms`

## Vérification

| Requête | Résultat |
|---|---|
| `GET http://localhost:8081/candidat` | liste des candidats |
| `GET http://localhost:8082/jobs` | liste des offres |
| `GET http://localhost:8085/candidatures` | liste des candidatures |
| `GET http://localhost:8083/api/meetings/hello` | `{"service":"meeting","message":"Hello from Meeting","port":8083}` |
| `GET http://localhost:8084/api/notifications/hello` | `{"service":"notification","message":"Hello from Notification","port":8084}` |

### Dashboard Eureka (http://localhost:8761)

Les cinq services sont enregistrés en même temps, et MEETING a **deux instances** (ports 8083 et 8093) :

![Dashboard Eureka](captures/eureka-dashboard.png)
