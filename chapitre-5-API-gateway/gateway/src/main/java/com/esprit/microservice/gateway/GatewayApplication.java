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
     */
    @Bean
    public RouteLocator gatewayRoutes(RouteLocatorBuilder builder) {
        return builder.routes()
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
