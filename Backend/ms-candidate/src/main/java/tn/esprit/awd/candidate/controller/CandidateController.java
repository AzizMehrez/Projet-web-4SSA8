package tn.esprit.awd.candidate.controller;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/** Placeholder controller — ping endpoint aligned with Gateway `/api/candidates/**`. */
@RestController
@RequestMapping("/api/candidates")
@Tag(name = "Candidate", description = "Gestion des candidats")
public class CandidateController {

    @Operation(summary = "Ping candidate service")
    @ApiResponse(responseCode = "200", description = "Service up")
    @GetMapping("/ping")
    public Map<String, String> ping() {
        return Map.of("status", "ok", "service", "candidate");
    }
}
