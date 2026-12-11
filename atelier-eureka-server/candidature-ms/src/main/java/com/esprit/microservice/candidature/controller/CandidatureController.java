package com.esprit.microservice.candidature.controller;

import com.esprit.microservice.candidature.entity.Candidature;
import com.esprit.microservice.candidature.repository.CandidatureRepository;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/candidatures")
public class CandidatureController {

    private final CandidatureRepository repository;

    public CandidatureController(CandidatureRepository repository) {
        this.repository = repository;
    }

    @GetMapping
    public List<Candidature> findAll() {
        return repository.findAll();
    }

    @GetMapping("/{id}")
    public Candidature findById(@PathVariable Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Candidature introuvable"));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Candidature create(@RequestBody Candidature candidature) {
        return repository.save(candidature);
    }
}
