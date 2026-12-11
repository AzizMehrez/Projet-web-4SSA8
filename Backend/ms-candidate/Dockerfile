FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
COPY target/ms-candidate-0.0.1-SNAPSHOT.jar app.jar
EXPOSE 8081
ENTRYPOINT ["java","-Dspring.profiles.active=docker","-jar","/app/app.jar"]
