package tn.esprit.awd.gateway.controller;

import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Mono;

@RestController
public class FallbackController {

    @GetMapping("/fallback/candidates")
    public Mono<ResponseEntity<Map<String, Object>>> candidatesFallback() {
        return Mono.just(ResponseEntity.ok(Map.of(
                "message", "Service Candidate temporairement indisponible",
                "degraded", true
        )));
    }
}
