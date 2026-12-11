package tn.esprit.awd.candidate.config;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import tn.esprit.awd.candidate.entity.Address;
import tn.esprit.awd.candidate.entity.Candidate;
import tn.esprit.awd.candidate.repository.CandidateRepository;

@Configuration
@Profile("docker")
public class DockerDataInitializer {

    @Bean
    CommandLineRunner seedCandidates(CandidateRepository repository) {
        return args -> {
            if (repository.count() > 0) {
                return;
            }
            Candidate sami = new Candidate("Sami", "Ben Ali", "sami@example.com");
            sami.setAddress(new Address("Rue de la République", "12", "1000"));
            repository.save(sami);

            Candidate amira = new Candidate("Amira", "Trabelsi", "amira@example.com");
            amira.setAddress(new Address("Avenue Habib Bourguiba", "45", "1002"));
            repository.save(amira);
        };
    }
}
