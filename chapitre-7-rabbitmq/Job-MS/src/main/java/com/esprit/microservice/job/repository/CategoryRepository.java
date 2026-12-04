package com.esprit.microservice.job.repository;

import com.esprit.microservice.job.entity.Category;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CategoryRepository extends JpaRepository<Category, Long> {
}
