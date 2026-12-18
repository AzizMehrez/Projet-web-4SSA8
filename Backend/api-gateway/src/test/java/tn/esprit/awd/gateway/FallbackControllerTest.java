package tn.esprit.awd.gateway;

import org.junit.jupiter.api.Test;
import org.springframework.test.web.reactive.server.WebTestClient;
import tn.esprit.awd.gateway.controller.FallbackController;

class FallbackControllerTest {

    private final WebTestClient client = WebTestClient.bindToController(new FallbackController()).build();

    @Test
    void candidateFallbackSignalsServiceUnavailable() {
        client.get().uri("/fallback/candidates")
                .exchange()
                .expectStatus().isEqualTo(503)
                .expectBody()
                .jsonPath("$.degraded").isEqualTo(true)
                .jsonPath("$.message").isEqualTo("Service Candidate temporairement indisponible");
    }
}
