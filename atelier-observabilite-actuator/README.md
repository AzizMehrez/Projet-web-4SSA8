# Atelier — Observabilité avec Spring Boot Actuator

Architecture Web Distribuée — ESPRIT 2026-2027.
Cet atelier fait suite à l'atelier `atelier-eureka-server` : on repart du serveur Eureka et des microservices déjà enregistrés.

## Équipe

| Membre | Microservice |
|---|---|
| Mohamed Aziz Mehrez | Candidat |
| Mohamed Rayen Sboui | Job |
| Maryem Slatni | Candidature |
| Mohamed Ezzedine Zouiten | Meeting (Node.js) |
| Dhia Jbali | Notification (Python) |
| Samer Mfarrej | Eureka Server |

## Point de départ

| Microservice | Port | Ce qui a été ajouté |
|---|---|---|
| Eureka Server | 8761 | rien : le dashboard sert à observer |
| Candidat (H2) | 8081 | Actuator, `/actuator/info`, metrics, loggers |
| Job (MySQL) | 8082 | Actuator, santé MySQL, **HealthIndicator personnalisé** `jobCatalog` |
| Candidature (MySQL) | 8085 | Actuator, `/actuator/info` |
| Meeting (Node.js) | 8083 | routes `/health` et `/info`, URL déclarées dans Eureka |
| Notification (Python) | 8084 | routes `/health` et `/info`, URL déclarées dans Eureka |

**Ordre de démarrage :** MySQL (XAMPP ou WAMP), puis `eureka-server`, puis `candidat-ms`, `candidature-ms` et `job-ms`, puis `meeting-ms` et `notification-ms`.

---

## Partie 1 : mise en place de Spring Boot Actuator

### Étape 1 : dépendance (Candidat, Job, Candidature)

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-actuator</artifactId>
</dependency>
```

### Étape 2 : endpoints exposés (`application.properties`)

```properties
management.endpoints.web.exposure.include=health,info,metrics,loggers
management.endpoint.health.show-details=always
eureka.client.healthcheck.enabled=true
management.info.env.enabled=true

info.app.name=job
info.app.version=1.0.0
info.app.description=Microservice de gestion des offres
info.app.team=4SSA8 - Projet Web
```

`loggers` a été ajouté à la liste afin de pouvoir changer le niveau des logs à chaud (voir plus bas).

---

## Partie 2 : lire l'état d'un microservice

### Étape 1 : `/actuator/health` (Job)

`GET http://localhost:8082/actuator/health` renvoie les composants `db` (MySQL), `diskSpace`, `discoveryComposite` et `ping`, ainsi que notre indicateur personnalisé `jobCatalog` :

![Job health UP](captures/job-health-up.png)

#### HealthIndicator personnalisé : `jobCatalog`

Le fichier [`JobCatalogHealthIndicator`](job-ms/src/main/java/com/esprit/microservice/job/health/JobCatalogHealthIndicator.java) ajoute un composant `jobCatalog` à `/actuator/health` :

- **UP** quand le catalogue est lisible ; il publie alors `totalJobs` et `availableJobs` ;
- **DOWN** (avec l'exception) quand le catalogue ne peut pas être lu. Le service passe alors DOWN, et l'instance aussi dans Eureka.

```java
@Component
public class JobCatalogHealthIndicator implements HealthIndicator {
    @Override
    public Health health() {
        try {
            long total = jobRepository.count();
            long available = jobRepository.findAll().stream().filter(Job::isAvailable).count();
            return Health.up().withDetail("totalJobs", total).withDetail("availableJobs", available).build();
        } catch (Exception e) {
            return Health.down(e).withDetail("reason", "Catalogue des offres inaccessible").build();
        }
    }
}
```

### Étape 2 : provoquer une panne de la base de données

1. Arrêt de MySQL (XAMPP).
2. `GET http://localhost:8082/actuator/health` passe à **DOWN** (HTTP 503). Les composants `db` et `jobCatalog` sont DOWN :

![Job health DOWN](captures/job-health-down.png)

3. Dashboard Eureka : **JOB** passe **DOWN**, grâce à `eureka.client.healthcheck.enabled=true`. **CANDIDATURE**, qui utilise aussi MySQL, passe DOWN de la même façon. CANDIDAT (H2), MEETING et NOTIFICATION restent UP :

![Eureka JOB DOWN](captures/eureka-dashboard-job-down.png)

4. Après le redémarrage de MySQL, Job et Candidature repassent **UP**. Il faut compter environ 30 à 60 s, le temps du prochain heartbeat :

![Eureka JOB UP again](captures/eureka-dashboard-job-up-again.png)

> Le bandeau rouge « EMERGENCY! » correspond au mode *self-preservation* d'Eureka. Il apparaît après le redémarrage simultané de plusieurs services et ne gêne pas l'atelier.

### Étape 3 : `/actuator/info` (Candidat)

```properties
info.app.name=candidat
info.app.version=1.0.0
info.app.description=Microservice de gestion des candidats
info.app.team=4SSA8 - Projet Web
```

![Candidat info](captures/candidat-info.png)

Le lien de chaque instance dans le dashboard Eureka pointe vers `/actuator/info` (`statusPageUrl`).

### Étape 4 : `/actuator/metrics`

1. `GET /actuator/metrics` : liste des métriques disponibles (`jvm.memory.used`, `jvm.threads.live`, `hikaricp.connections`, `http.server.requests`…).
2. `GET /actuator/metrics/jvm.memory.used` : mémoire JVM utilisée (environ 175 Mo pendant notre test).
3. Après plusieurs appels à `GET /candidat` (puis `GET /candidat/1` et `GET /candidat/99`, ce dernier en 404), on lit `GET /actuator/metrics/http.server.requests` :

![http.server.requests](captures/candidat-metrics-http-requests.png)

![http.server.requests status 200](captures/candidat-metrics-status-200.png)

**Question :** combien de requêtes HTTP Candidat a-t-il traitées (COUNT) ? Quelle est la durée de la requête la plus lente (MAX) ? Que donne `?tag=status:200` ?

**Réponse :**

- **COUNT = 21** : Candidat a traité 21 requêtes HTTP depuis son démarrage. Ce compteur inclut **toutes** les requêtes, y compris celles faites sur `/actuator/*` (health, info, metrics, loggers).
- **MAX = 0,090 s (environ 90 ms)** : c'est la requête la plus lente, en pratique le premier appel à `/candidat`, qui paie le « préchauffage » (initialisation de la `DispatcherServlet`, de JPA et de H2). Les appels suivants ne prennent que quelques millisecondes (TOTAL_TIME ≈ 0,38 s pour 21 requêtes).
- **`?tag=status:200`** filtre la métrique sur les réponses dont le code HTTP vaut 200 : on obtient **COUNT = 19**. Les 2 autres requêtes sont `GET /candidat/99` (**404**) et `POST /actuator/loggers/...` (**204**). Le tag `status` disparaît alors de `availableTags` et `outcome` ne vaut plus que `SUCCESS`. On peut combiner les filtres, par exemple `?tag=uri:/candidat&tag=status:200`.

### `/actuator/loggers` : changer le niveau des logs sans redémarrer

```bash
# lire le niveau actuel
curl http://localhost:8081/actuator/loggers/com.esprit.microservice
# -> {"effectiveLevel":"INFO"}

# passer en DEBUG à chaud (HTTP 204)
curl -X POST http://localhost:8081/actuator/loggers/com.esprit.microservice \
     -H "Content-Type: application/json" -d '{"configuredLevel":"DEBUG"}'
# -> {"configuredLevel":"DEBUG","effectiveLevel":"DEBUG"}

# revenir au niveau par défaut
curl -X POST http://localhost:8081/actuator/loggers/com.esprit.microservice \
     -H "Content-Type: application/json" -d '{"configuredLevel":null}'
```

![Candidat loggers](captures/candidat-loggers.png)

---

## Partie 5 : santé des services Node.js et Python (travail en équipe)

### Tâche 1 : Meeting (Node.js / Express)

- `GET /health` renvoie `{"status":"UP"}` avec le code 200.
- `GET /info` renvoie le nom, la version et la description, **lus dans `package.json`**.
- Dans la configuration de `eureka-js-client`, on déclare :

```js
instance: {
  app: 'MEETING',
  homePageUrl:    `http://localhost:${PORT}/`,
  healthCheckUrl: `http://localhost:${PORT}/health`,
  statusPageUrl:  `http://localhost:${PORT}/info`,
  ...
}
```

![Meeting health](captures/meeting-health.png)
![Meeting info](captures/meeting-info.png)

Dans le dashboard, le lien de l'instance **MEETING** (`localhost:meeting:8083`) ouvre bien `/info`. Dans l'atelier précédent, l'instance MEETING n'avait pas de lien.

### Tâche 2 : Notification (Python / FastAPI)

- Routes `GET /health` et `GET /info` dans FastAPI.
- Les URL sont déclarées dans l'appel au client `py-eureka-client` (dans le `lifespan`) :

```python
await eureka_client.init_async(
    eureka_server="http://localhost:8761/eureka",
    app_name="NOTIFICATION",
    instance_port=PORT,
    health_check_url=f"http://127.0.0.1:{PORT}/health",
    status_page_url=f"http://127.0.0.1:{PORT}/info",
    home_page_url=f"http://127.0.0.1:{PORT}/",
)
```

![Notification health](captures/notification-health.png)
![Notification info](captures/notification-info.png)

Vérification dans le registre, avec `GET http://localhost:8761/eureka/apps/NOTIFICATION` : les deux URL apparaissent bien (`statusPageUrl` et `healthCheckUrl`) :

![Registre NOTIFICATION](captures/notification-registry.png)

### Dashboard Eureka, tous les services UP

![Eureka UP](captures/eureka-dashboard-up.png)

---

## Lancement

```bash
# Spring Boot (dans chaque dossier : eureka-server, candidat-ms, job-ms, candidature-ms)
mvn spring-boot:run

# Meeting
cd meeting-ms && npm install && npm start            # PORT=8083 par défaut

# Notification
cd notification-ms && pip install -r requirements.txt && python main.py   # PORT=8084 par défaut
```
