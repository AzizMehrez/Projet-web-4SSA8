package com.esprit.microservice.candidat.config;

import com.esprit.microservice.candidat.entity.Candidat;
import com.esprit.microservice.candidat.repository.CandidatRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class DataInitializer {

    @Bean
    CommandLineRunner seedCandidats(CandidatRepository repository) {
        return args -> {
            if (repository.count() == 0) {
                Candidat c1 = new Candidat();
                c1.setNom("Ben Ali");
                c1.setPrenom("Sami");
                c1.setEmail("sami.benali@example.com");
                repository.save(c1);

                Candidat c2 = new Candidat();
                c2.setNom("Trabelsi");
                c2.setPrenom("Amira");
                c2.setEmail("amira.trabelsi@example.com");
                repository.save(c2);
            }
        };
    }
}
