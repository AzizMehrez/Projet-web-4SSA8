#!/usr/bin/env bash
# JobBoard Validation 1 - local start (Linux/macOS)
set -euo pipefail
cd "$(dirname "$0")"

echo "[0/3] Starting Keycloak, MongoDB and RabbitMQ in Docker (sign-in, interviews, e-mails)..."
docker compose up -d keycloak mongo-interview rabbitmq || echo "Docker is not available: sign-in, interviews and e-mails will not work."

echo "[1/3] Building Java modules..."
mvn -DskipTests package

echo "[2/3] Starting infra + business services..."
mvn -pl eureka-server spring-boot:run &
sleep 15
mvn -pl config-server spring-boot:run &
sleep 10
mvn -pl api-gateway spring-boot:run &
mvn -pl ms-candidate spring-boot:run -Dspring-boot.run.profiles=h2 &
mvn -pl ms-job spring-boot:run -Dspring-boot.run.profiles=h2 &
mvn -pl ms-application spring-boot:run -Dspring-boot.run.profiles=h2 &
( cd ms-interview && npm install && npm start ) &

echo "[3/3] Starting ms-notification..."
( cd ms-notification && python -m uvicorn app.main:app --port 8085 ) &

echo "Eureka:        http://localhost:8761"
echo "Gateway:       http://localhost:8080/actuator/health"
echo "Candidate:     http://localhost:8081/actuator/health"
echo "Interview:     http://localhost:8084/health"
echo "Notification:  http://localhost:8085/actuator/health"
echo "Keycloak:      http://localhost:8180 (admin / admin)"
echo "Stop with: pkill -f 'spring-boot:run' ; pkill -f 'uvicorn app.main'"
