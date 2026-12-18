package tn.esprit.awd.gateway.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.convert.converter.Converter;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.config.annotation.web.reactive.EnableWebFluxSecurity;
import org.springframework.security.config.web.server.ServerHttpSecurity;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.security.web.server.SecurityWebFilterChain;
import reactor.core.publisher.Mono;

import java.util.Collection;
import java.util.List;
import java.util.Map;

/**
 * The gateway is the OAuth2 resource server of the platform (Chapitre 8, Atelier 1): it validates the
 * Keycloak JWT and applies role-based access control before routing.
 *
 * <pre>
 * Public          GET jobs and categories, health, Swagger, circuit-breaker fallbacks
 * CANDIDATE       /api/candidates/me, /api/applications/me/** (own profile and own applications)
 * RECRUITER       jobs and categories (write), candidates, applications, interviews, notifications (read)
 * ADMIN           everything a recruiter can do + every DELETE, test e-mails, gateway actuator
 * </pre>
 */
@Configuration
@EnableWebFluxSecurity
public class SecurityConfig {

    static final String ADMIN = "ADMIN";
    static final String RECRUITER = "RECRUITER";
    static final String CANDIDATE = "CANDIDATE";

    @Bean
    SecurityWebFilterChain securityWebFilterChain(ServerHttpSecurity http,
                                                  @Value("${jobboard.security.enabled:true}") boolean enabled) {
        http.csrf(ServerHttpSecurity.CsrfSpec::disable)
                .httpBasic(ServerHttpSecurity.HttpBasicSpec::disable)
                .formLogin(ServerHttpSecurity.FormLoginSpec::disable);

        if (!enabled) {
            return http.authorizeExchange(exchange -> exchange.anyExchange().permitAll()).build();
        }

        return http
                .authorizeExchange(exchange -> exchange
                        .pathMatchers(HttpMethod.OPTIONS).permitAll()
                        // Platform and documentation
                        .pathMatchers("/actuator/health/**", "/actuator/info", "/fallback/**").permitAll()
                        .pathMatchers("/swagger-ui.html", "/swagger-ui/**", "/webjars/**", "/v3/api-docs/**",
                                "/ms-candidate/v3/api-docs/**", "/ms-job/v3/api-docs/**").permitAll()
                        .pathMatchers("/ms-notification/health", "/ms-notification/actuator/**").permitAll()
                        .pathMatchers("/actuator/**", "/ms-notification/**").hasRole(ADMIN)
                        // Public job board
                        .pathMatchers(HttpMethod.GET, "/api/jobs/**", "/api/categories/**").permitAll()
                        // Candidate self-service (identity comes from the token, see IdentityHeadersFilter)
                        .pathMatchers("/api/candidates/me", "/api/candidates/me/**",
                                "/api/applications/me", "/api/applications/me/**").hasRole(CANDIDATE)
                        // Deletions and test e-mails are administrator actions
                        .pathMatchers(HttpMethod.DELETE, "/api/**").hasRole(ADMIN)
                        .pathMatchers(HttpMethod.POST, "/api/notifications/test").hasRole(ADMIN)
                        // Recruiting desk
                        .pathMatchers("/api/jobs/**", "/api/categories/**", "/api/candidates/**",
                                "/api/addresses/**", "/api/applications/**", "/api/interviews/**",
                                "/api/notifications/**").hasAnyRole(RECRUITER, ADMIN)
                        // Anything else, including the raw discovery-locator routes (/ms-candidate/**, ...),
                        // would bypass the rules above: administrators only.
                        .anyExchange().hasRole(ADMIN))
                .oauth2ResourceServer(oauth -> oauth.jwt(jwt -> jwt.jwtAuthenticationConverter(keycloakRoles())))
                .build();
    }

    /** Keycloak puts realm roles in {@code realm_access.roles}; Spring expects {@code ROLE_*} authorities. */
    static Converter<Jwt, Mono<AbstractAuthenticationToken>> keycloakRoles() {
        return jwt -> Mono.just(new JwtAuthenticationToken(jwt, realmRoles(jwt), jwt.getClaimAsString("email")));
    }

    static Collection<GrantedAuthority> realmRoles(Jwt jwt) {
        Object realmAccess = jwt.getClaims().get("realm_access");
        if (!(realmAccess instanceof Map<?, ?> access) || !(access.get("roles") instanceof List<?> roles)) {
            return List.of();
        }
        return roles.stream()
                .map(String::valueOf)
                .<GrantedAuthority>map(role -> new SimpleGrantedAuthority("ROLE_" + role))
                .toList();
    }
}
