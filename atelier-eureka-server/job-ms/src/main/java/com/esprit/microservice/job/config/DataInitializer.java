package com.esprit.microservice.job.config;

import com.esprit.microservice.job.entity.Job;
import com.esprit.microservice.job.repository.JobRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class DataInitializer {
    @Bean
    CommandLineRunner seed(JobRepository repository) {
        return args -> {
            if (repository.count() == 0) {
                Job j1 = new Job();
                j1.setName("Développeur Java");
                j1.setDescription("Microservices Spring Boot");
                j1.setAvailable(true);
                repository.save(j1);

                Job j2 = new Job();
                j2.setName("Ingénieur DevOps");
                j2.setDescription("CI/CD et Kubernetes");
                j2.setAvailable(true);
                repository.save(j2);
            }
        };
    }
}
