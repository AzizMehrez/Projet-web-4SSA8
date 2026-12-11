# Atelier 8 — Dockerisation / déploiement d’un MS

Architecture Web Distribuée — ESPRIT.  
PDF de consigne : [`Atelier_-_Dockerisation_d_un_MS.pdf`](./Atelier_-_Dockerisation_d_un_MS.pdf).

Ce rendu dockerise le microservice JobBoard **`ms-candidate`** (`Backend/ms-candidate`).

| Élément | Valeur |
|---|---|
| Image locale | `ms-candidate` |
| Port dans le conteneur | `8081` |
| Map locale (Partie I) | `8083:8081` |
| Map KillerCoda (Partie II) | `8082:8081` |
| Liste | `GET /api/candidates` |
| Par id | `GET /api/candidates/{id}` |
| Profile Spring dans l’image | `docker` (H2, sans Eureka / Rabbit / Config) |

---

## Partie I — Dockerisation locale

### 1. Prérequis

- Docker Desktop (Windows)
- JDK 17 + Maven

### 2. Générer le jar

Depuis `Backend/` :

```bash
mvn -pl ms-candidate -am clean package -DskipTests
```

Le jar attendu : `Backend/ms-candidate/target/ms-candidate-0.0.1-SNAPSHOT.jar`.

### 3. Dockerfile

Le fichier `Backend/ms-candidate/Dockerfile` :

- base `eclipse-temurin:17-jre-alpine`
- copie le jar
- expose `8081`
- démarre avec `-Dspring.profiles.active=docker` (H2 + seed, sans dépendances externes)

### 4. Construire l’image

```bash
cd Backend/ms-candidate
docker build -t ms-candidate .
```

Vérifier : Docker Desktop → Images → `ms-candidate`, ou `docker images`.

### 5. Lancer le conteneur

```bash
docker run -p 8083:8081 --name candidateContainer ms-candidate
```

Tester :

- http://localhost:8083/api/candidates  
- http://localhost:8083/api/candidates/1  

---

## Partie II — Docker Hub + KillerCoda

### 1. Connexion Hub

```bash
docker login
```

### 2. Taguer puis pousser

Remplacer `<dockerhub-username>` par votre compte Docker Hub :

```bash
docker tag ms-candidate <dockerhub-username>/ms-candidate:v1.0
docker push <dockerhub-username>/ms-candidate:v1.0
```

### 3. KillerCoda (Playgrounds → Ubuntu)

Sur la machine cloud (pas d’accès aux images locales) :

```bash
docker pull <dockerhub-username>/ms-candidate:v1.0
docker images
docker run -d -p 8082:8081 --name candidat1 <dockerhub-username>/ms-candidate:v1.0
docker ps
curl http://localhost:8082/api/candidates
```

Optionnel : menu Traffic / Ports → port custom `8082` → Access → ajouter `/api/candidates` à l’URL.

---

## Note compose JobBoard

`Backend/docker-compose.yml` continue d’utiliser le profile **par défaut** (MySQL + Eureka + Rabbit). Le profile `docker` est réservé à l’atelier (image standalone / KillerCoda).
