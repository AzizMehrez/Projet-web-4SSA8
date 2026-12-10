package com.esprit.microservice.candidature.repository;

import com.esprit.microservice.candidature.entity.Candidature;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CandidatureRepository extends JpaRepository<Candidature, Long> {
}
