package tn.esprit.awd.candidate.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import tn.esprit.awd.candidate.dto.CandidateRequest;
import tn.esprit.awd.candidate.dto.CandidateResponse;
import tn.esprit.awd.candidate.service.CandidateService;

import java.net.URI;
import java.util.List;

@RestController
@RequestMapping("/api/candidates")
@Tag(name = "Candidate", description = "Gestion des candidats")
public class CandidateController {

    private final CandidateService candidateService;

    public CandidateController(CandidateService candidateService) {
        this.candidateService = candidateService;
    }

    @Operation(summary = "Lister les candidats")
    @ApiResponse(responseCode = "200", description = "Liste des candidats")
    @GetMapping
    public List<CandidateResponse> findAll() {
        return candidateService.findAll();
    }

    /** Set by the API Gateway from the verified Keycloak token; clients cannot send it themselves. */
    static final String USER_EMAIL = "X-User-Email";

    @Operation(summary = "Profil du candidat connecté (identité transmise par la gateway)")
    @GetMapping("/me")
    public CandidateResponse me(@RequestHeader(value = USER_EMAIL, required = false) String email) {
        return candidateService.findByEmail(requireIdentity(email));
    }

    @Operation(summary = "Créer ou mettre à jour le profil du candidat connecté")
    @PutMapping("/me")
    public CandidateResponse saveMe(@RequestHeader(value = USER_EMAIL, required = false) String email,
                                    @Valid @RequestBody CandidateRequest request) {
        return candidateService.saveOwnProfile(requireIdentity(email), request);
    }

    @Operation(summary = "Trouver un candidat par e-mail (appel interne de ms-application)")
    @GetMapping("/by-email")
    public CandidateResponse findByEmail(@RequestParam String email) {
        return candidateService.findByEmail(email);
    }

    private static String requireIdentity(String email) {
        if (email == null || email.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Sign in through the API Gateway first");
        }
        return email;
    }

    @Operation(summary = "Obtenir un candidat par id")
    @GetMapping("/{id}")
    public CandidateResponse findById(@PathVariable Long id) {
        return candidateService.findById(id);
    }

    @Operation(summary = "Créer un candidat")
    @ApiResponse(responseCode = "201", description = "Candidat créé")
    @PostMapping
    public ResponseEntity<CandidateResponse> create(@Valid @RequestBody CandidateRequest request) {
        CandidateResponse created = candidateService.create(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}").buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(created);
    }

    @Operation(summary = "Mettre à jour un candidat")
    @PutMapping("/{id}")
    public CandidateResponse update(@PathVariable Long id, @Valid @RequestBody CandidateRequest request) {
        return candidateService.update(id, request);
    }

    @Operation(summary = "Supprimer un candidat")
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        candidateService.delete(id);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Assigner une adresse à un candidat")
    @PutMapping("/{id}/address/{addressId}")
    public CandidateResponse assignAddress(@PathVariable Long id, @PathVariable Long addressId) {
        return candidateService.assignAddress(id, addressId);
    }

    @Operation(summary = "Retirer l'adresse d'un candidat")
    @DeleteMapping("/{id}/address")
    public CandidateResponse removeAddress(@PathVariable Long id) {
        return candidateService.removeAddress(id);
    }
}
