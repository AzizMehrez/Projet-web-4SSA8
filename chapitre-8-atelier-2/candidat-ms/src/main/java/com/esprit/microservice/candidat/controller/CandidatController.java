package com.esprit.microservice.candidat.controller;

import com.esprit.microservice.candidat.entity.Candidat;
import com.esprit.microservice.candidat.repository.CandidatRepository;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/candidats")
public class CandidatController {

    private final CandidatRepository candidatRepository;

    public CandidatController(CandidatRepository candidatRepository) {
        this.candidatRepository = candidatRepository;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('user','admin')")
    public List<Candidat> findAll() {
        return candidatRepository.findAll();
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('user','admin')")
    public Candidat findById(@PathVariable Long id) {
        return candidatRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Candidat not found"));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('admin')")
    public Candidat create(@Valid @RequestBody Candidat candidat) {
        return candidatRepository.save(candidat);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('admin')")
    public void delete(@PathVariable Long id) {
        if (!candidatRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Candidat not found");
        }
        candidatRepository.deleteById(id);
    }
}
