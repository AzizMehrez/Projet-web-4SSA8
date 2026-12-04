package com.esprit.microservice.job.repository;

import com.esprit.microservice.job.entity.Job;
import org.springframework.data.jpa.repository.JpaRepository;

public interface JobRepository extends JpaRepository<Job, Long> {
}
