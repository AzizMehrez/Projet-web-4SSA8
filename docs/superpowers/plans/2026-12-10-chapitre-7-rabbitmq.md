# Chapitre 7 RabbitMQ Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire PDF RabbitMQ Job→Candidat text notifications into JobBoard `ms-job` and `ms-candidate`.

**Architecture:** `ms-job` publishes a String to durable queue `jobQueue` after MySQL save; `ms-candidate` declares the queue and `@RabbitListener` prints a console notification.

**Tech Stack:** Spring Boot, Spring AMQP (`spring-boot-starter-amqp` already in both poms), RabbitMQ 3.13 via Docker Compose.

## Global Constraints

- Packages stay under `tn.esprit.awd.job` / `tn.esprit.awd.candidate` (no `com.esprit.microservice` atelier folder).
- Message format exactly: `Nouvelle offre disponible : <job name>` (plain String, no JSON DTO).
- Queue name exactly: `jobQueue`, durable.
- Do not change Gateway routes, Eureka names, or REST controller paths.
- Branch name: `chapitre-7-RabbitMQ`; push to `origin` (Projet-web-4SSA8).

---

### Task 1: Candidate queue + consumer

**Files:**
- Create: `Backend/ms-candidate/src/main/java/tn/esprit/awd/candidate/config/RabbitMQConfig.java`
- Create: `Backend/ms-candidate/src/main/java/tn/esprit/awd/candidate/consumer/JobConsumer.java`
- Modify: `Backend/ms-candidate/src/main/resources/application.yml`

**Interfaces:**
- Produces: `RabbitMQConfig.JOB_QUEUE` (`"jobQueue"`), durable `Queue` bean, `JobConsumer.recevoirNotification(String)`

- [ ] **Step 1: Add `RabbitMQConfig`**

```java
package tn.esprit.awd.candidate.config;

import org.springframework.amqp.core.Queue;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RabbitMQConfig {

    public static final String JOB_QUEUE = "jobQueue";

    @Bean
    public Queue jobQueue() {
        return new Queue(JOB_QUEUE, true);
    }
}
```

- [ ] **Step 2: Add `JobConsumer`**

```java
package tn.esprit.awd.candidate.consumer;

import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Service;
import tn.esprit.awd.candidate.config.RabbitMQConfig;

@Service
public class JobConsumer {

    @RabbitListener(queues = RabbitMQConfig.JOB_QUEUE)
    public void recevoirNotification(String message) {
        System.out.println("===========================");
        System.out.println("    NOUVELLE NOTIFICATION   ");
        System.out.println("===========================");
        System.out.println(message);
        System.out.println("===========================");
    }
}
```

- [ ] **Step 3: Update candidate `application.yml` rabbit section**

Replace the rabbitmq block so connection is explicit and listeners start:

```yaml
  rabbitmq:
    host: localhost
    port: 5672
    username: guest
    password: guest
    listener:
      simple:
        auto-startup: true
```

Keep `management.health.rabbit.enabled: false`.

- [ ] **Step 4: Compile candidate**

Run: `mvn -f Backend/ms-candidate/pom.xml -q -DskipTests compile`  
Expected: BUILD SUCCESS

---

### Task 2: Job producer + create() publish

**Files:**
- Create: `Backend/ms-job/src/main/java/tn/esprit/awd/job/producer/JobProducer.java`
- Modify: `Backend/ms-job/src/main/java/tn/esprit/awd/job/service/JobService.java`
- Modify: `Backend/ms-job/src/main/resources/application.yml`

**Interfaces:**
- Consumes: `RabbitTemplate` (Boot auto-config)
- Produces: `JobProducer.envoyerNotification(String)`; `JobService.create` publishes after save

- [ ] **Step 1: Add `JobProducer`**

```java
package tn.esprit.awd.job.producer;

import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Service;

@Service
public class JobProducer {

    private final RabbitTemplate rabbitTemplate;

    public JobProducer(RabbitTemplate rabbitTemplate) {
        this.rabbitTemplate = rabbitTemplate;
    }

    public void envoyerNotification(String message) {
        rabbitTemplate.convertAndSend("jobQueue", message);
        System.out.println("Notification envoyée à RabbitMQ : " + message);
    }
}
```

- [ ] **Step 2: Inject producer into `JobService` and publish in `create()`**

Add field + constructor param `JobProducer jobProducer`. Replace `create` body with:

```java
public JobResponse create(JobRequest request) {
    Job job = new Job();
    JobMapper.updateEntity(job, request, categoryService.getCategory(request.categoryId()));
    Job savedJob = jobRepository.save(job);
    String message = "Nouvelle offre disponible : " + savedJob.getName();
    jobProducer.envoyerNotification(message);
    return JobMapper.toResponse(savedJob);
}
```

- [ ] **Step 3: Update job `application.yml` rabbit connection**

```yaml
  rabbitmq:
    host: localhost
    port: 5672
    username: guest
    password: guest
    listener:
      simple:
        auto-startup: false
```

Keep `management.health.rabbit.enabled: false`.

- [ ] **Step 4: Compile job**

Run: `mvn -f Backend/ms-job/pom.xml -q -DskipTests compile`  
Expected: BUILD SUCCESS

---

### Task 3: Docs + branch push

**Files:**
- Create/keep: `docs/superpowers/specs/2026-12-10-chapitre-7-rabbitmq-design.md`
- Create/keep: `docs/superpowers/plans/2026-12-10-chapitre-7-rabbitmq.md`
- Modify (light): `Backend/README.md` — one short RabbitMQ Job→Candidate note if a messaging section exists

- [ ] **Step 1: Create branch `chapitre-7-RabbitMQ`**
- [ ] **Step 2: Commit wiring + docs**
- [ ] **Step 3: Push to `origin` with `-u`**

Run: `git push -u origin HEAD`  
Expected: remote branch `chapitre-7-RabbitMQ` on Projet-web-4SSA8
