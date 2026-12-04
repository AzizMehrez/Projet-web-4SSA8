package com.esprit.microservice.job.config;

import com.esprit.microservice.job.entity.Category;
import com.esprit.microservice.job.repository.CategoryRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class DataInitializer {

    @Bean
    CommandLineRunner seedCategories(CategoryRepository categoryRepository) {
        return args -> {
            if (categoryRepository.count() == 0) {
                categoryRepository.save(new Category("Informatique"));
                categoryRepository.save(new Category("Marketing"));
                categoryRepository.save(new Category("Finance"));
            }
        };
    }
}
