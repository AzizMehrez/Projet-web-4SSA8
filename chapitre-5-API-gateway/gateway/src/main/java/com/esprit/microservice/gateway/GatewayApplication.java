package com.esprit.microservice.gateway;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.client.discovery.EnableDiscoveryClient;
import org.springframework.cloud.gateway.route.RouteLocator;
import org.springframework.cloud.gateway.route.builder.RouteLocatorBuilder;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
@EnableDiscoveryClient
public class GatewayApplication {

    public static void main(String[] args) {
        SpringApplication.run(GatewayApplication.class, args);
    }

    /**
     * Partie 3 — Méthode 1 : routes dynamiques via Eureka (lb://).
     * Partie 2 (statique) would use uri("http://localhost:8082") instead of lb://candidat.
     * Docs routes are registered first so /v3/api-docs is rewritten correctly.
     */
    @Bean
    public RouteLocator gatewayRoutes(RouteLocatorBuilder builder) {
        return builder.routes()
                .route("CandidatDocs", r -> r.path("/candidat/v3/api-docs/**")
                        .filters(f -> f.rewritePath("/candidat/(?<path>.*)", "/${path}"))
                        .uri("lb://candidat"))
                .route("JobDocs", r -> r.path("/jobs/v3/api-docs/**")
                        .filters(f -> f.rewritePath("/jobs/(?<path>.*)", "/${path}"))
                        .uri("lb://job"))
                .route("Candidat", r -> r.path("/candidat/**")
                        .filters(f -> f.circuitBreaker(c -> c
                                .setName("candidatCB")
                                .setFallbackUri("forward:/fallback/candidat")))
                        .uri("lb://candidat"))
                .route("Job", r -> r.path("/jobs/**")
                        .uri("lb://job"))
                .build();
    }
}
