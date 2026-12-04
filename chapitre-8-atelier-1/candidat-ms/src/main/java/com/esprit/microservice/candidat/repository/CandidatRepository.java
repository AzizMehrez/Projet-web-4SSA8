package com.esprit.microservice.candidat.repository;

import com.esprit.microservice.candidat.entity.Candidat;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CandidatRepository extends JpaRepository<Candidat, Long> {
}
