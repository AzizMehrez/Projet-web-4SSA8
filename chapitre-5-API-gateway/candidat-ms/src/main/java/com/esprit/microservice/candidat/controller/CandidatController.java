package com.esprit.microservice.candidat.controller;

import com.esprit.microservice.candidat.entity.Candidat;
import com.esprit.microservice.candidat.repository.CandidatRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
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
@RequestMapping("/candidat")
@Tag(name = "Candidat", description = "Gestion des candidats")
public class CandidatController {

    private final CandidatRepository candidatRepository;

    public CandidatController(CandidatRepository candidatRepository) {
        this.candidatRepository = candidatRepository;
    }

    @Operation(summary = "Lister tous les candidats")
    @ApiResponse(responseCode = "200", description = "Liste des candidats")
    @GetMapping
    public List<Candidat> findAll() {
        return candidatRepository.findAll();
    }

    @Operation(summary = "Récupérer un candidat par ID")
    @ApiResponse(responseCode = "200", description = "Candidat trouvé")
    @ApiResponse(responseCode = "404", description = "Candidat introuvable")
    @GetMapping("/{id}")
    public Candidat getCandidat(@PathVariable Long id) {
        return candidatRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Candidat introuvable"));
    }

    @Operation(summary = "Créer un candidat")
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Candidat create(@RequestBody Candidat candidat) {
        return candidatRepository.save(candidat);
    }
}
