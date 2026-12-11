package com.esprit.microservice.job.health;

import com.esprit.microservice.job.entity.Job;
import com.esprit.microservice.job.repository.JobRepository;
import org.springframework.boot.actuate.health.Health;
import org.springframework.boot.actuate.health.HealthIndicator;
import org.springframework.stereotype.Component;

/**
 * HealthIndicator personnalise : publie dans /actuator/health un composant "jobCatalog".
 * Il est UP tant que le catalogue des offres est lisible, et donne le nombre d'offres.
 * S'il est impossible de lire le catalogue, il passe DOWN, ainsi que le service et l'instance Eureka.
 */
@Component
public class JobCatalogHealthIndicator implements HealthIndicator {

    private final JobRepository jobRepository;

    public JobCatalogHealthIndicator(JobRepository jobRepository) {
        this.jobRepository = jobRepository;
    }

    @Override
    public Health health() {
        try {
            long total = jobRepository.count();
            long available = jobRepository.findAll().stream().filter(Job::isAvailable).count();
            return Health.up()
                    .withDetail("totalJobs", total)
                    .withDetail("availableJobs", available)
                    .build();
        } catch (Exception e) {
            return Health.down(e)
                    .withDetail("reason", "Catalogue des offres inaccessible")
                    .build();
        }
    }
}
