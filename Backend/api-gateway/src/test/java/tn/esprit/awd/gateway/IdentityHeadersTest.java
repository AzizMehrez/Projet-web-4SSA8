package tn.esprit.awd.gateway;

import org.junit.jupiter.api.Test;
import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.http.server.reactive.MockServerHttpRequest;
import org.springframework.mock.web.server.MockServerWebExchange;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;
import tn.esprit.awd.gateway.config.IdentityHeadersFilter;

import java.security.Principal;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

class IdentityHeadersTest {

    private final IdentityHeadersFilter filter = new IdentityHeadersFilter();

    private HttpHeaders forwarded(Principal principal) {
        var request = MockServerHttpRequest.get("/api/candidates/me")
                .header("X-User-Email", "spoofed@evil.test")
                .header("X-Roles", "ADMIN")
                .build();
        // Like a live Netty request: its headers cannot be modified in place.
        var readOnly = new org.springframework.http.server.reactive.ServerHttpRequestDecorator(request) {
            @Override
            public HttpHeaders getHeaders() {
                return HttpHeaders.readOnlyHttpHeaders(request.getHeaders());
            }
        };
        ServerWebExchange exchange = MockServerWebExchange.from(request).mutate().request(readOnly).build();
        if (principal != null) {
            exchange = exchange.mutate().principal(Mono.just(principal)).build();
        }
        AtomicReference<HttpHeaders> seen = new AtomicReference<>();
        GatewayFilterChain chain = ex -> {
            seen.set(ex.getRequest().getHeaders());
            return Mono.empty();
        };
        filter.filter(exchange, chain).block();
        return seen.get();
    }

    @Test
    void removesIdentityHeadersSentByTheClient() {
        HttpHeaders headers = forwarded(null);
        assertThat(headers.containsKey("X-User-Email")).isFalse();
        assertThat(headers.containsKey("X-Roles")).isFalse();
    }

    @Test
    void forwardsTheVerifiedIdentity() {
        Jwt jwt = Jwt.withTokenValue("token").header("alg", "none")
                .claims(c -> c.putAll(Map.of("email", "candidate@jobboard.local", "name", "Sami Candidate")))
                .build();
        var auth = new JwtAuthenticationToken(jwt, List.of(new SimpleGrantedAuthority("ROLE_CANDIDATE")));

        HttpHeaders headers = forwarded(auth);
        assertThat(headers.getFirst("X-User-Email")).isEqualTo("candidate@jobboard.local");
        assertThat(headers.getFirst("X-User-Name")).isEqualTo("Sami Candidate");
        assertThat(headers.getFirst("X-User-Roles")).isEqualTo("CANDIDATE");
    }
}
