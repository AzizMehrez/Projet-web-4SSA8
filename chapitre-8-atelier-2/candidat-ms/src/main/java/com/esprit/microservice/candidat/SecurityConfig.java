package com.esprit.microservice.candidat;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.convert.converter.Converter;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;

import java.util.Collection;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    private static final String CANDIDAT_CLIENT_ID = "candidat-service";

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .authorizeHttpRequests(auth -> auth
                        // Autoriser Swagger et Actuator
                        .requestMatchers("/actuator/**").permitAll()
                        // Lecture pour user et admin
                        .requestMatchers(HttpMethod.GET, "/candidats/**").hasAnyRole("user", "admin")
                        // Écriture réservée à admin
                        .requestMatchers(HttpMethod.POST, "/candidats/**").hasRole("admin")
                        .requestMatchers(HttpMethod.PUT, "/candidats/**").hasRole("admin")
                        .requestMatchers(HttpMethod.DELETE, "/candidats/**").hasRole("admin")
                        // Toutes les autres requêtes nécessitent un token
                        .anyRequest().authenticated()
                )
                .oauth2ResourceServer(oauth2 -> oauth2.jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthenticationConverter())));

        return http.build();
    }

    @Bean
    public Converter<Jwt, ? extends AbstractAuthenticationToken> jwtAuthenticationConverter() {
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(this::extractAuthorities);
        return converter;
    }

    /**
     * Maps Keycloak client roles of "candidat-service" to Spring authorities ROLE_user / ROLE_admin.
     */
    private Collection<GrantedAuthority> extractAuthorities(Jwt jwt) {
        Set<String> roles = new HashSet<>();

        Map<String, Object> resourceAccess = jwt.getClaim("resource_access");
        if (resourceAccess != null && resourceAccess.get(CANDIDAT_CLIENT_ID) instanceof Map<?, ?> clientAccess) {
            Object rolesObj = clientAccess.get("roles");
            if (rolesObj instanceof List<?> list) {
                list.forEach(role -> roles.add(String.valueOf(role)));
            }
        }

        // Also accept realm roles if present
        Map<String, Object> realmAccess = jwt.getClaim("realm_access");
        if (realmAccess != null && realmAccess.get("roles") instanceof List<?> list) {
            list.forEach(role -> roles.add(String.valueOf(role)));
        }

        return roles.stream()
                .map(role -> role.startsWith("ROLE_") ? role : "ROLE_" + role)
                .map(SimpleGrantedAuthority::new)
                .collect(Collectors.toSet());
    }
}
