package tn.esprit.awd.gateway.controller;

import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import reactor.core.publisher.Mono;

@RestController
public class FallbackController {

    @GetMapping("/fallback/candidates")
    public Mono<ResponseEntity<Map<String, Object>>> candidatesFallback() {
        // 503 (not 200) so clients and monitors can tell a degraded response from a real one.
        return Mono.just(ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of(
                "message", "Service Candidate temporairement indisponible",
                "degraded", true
        )));
    }
}
