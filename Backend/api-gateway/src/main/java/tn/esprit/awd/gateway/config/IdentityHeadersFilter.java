package tn.esprit.awd.gateway.config;

import org.springframework.cloud.gateway.filter.GatewayFilterChain;
import org.springframework.cloud.gateway.filter.GlobalFilter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpHeaders;
import org.springframework.http.server.reactive.ServerHttpRequest;
import org.springframework.http.server.reactive.ServerHttpRequestDecorator;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ServerWebExchange;
import reactor.core.publisher.Mono;

import java.util.stream.Collectors;

/**
 * Passes the verified identity to the services as headers, so they can serve "my profile" and
 * "my applications" without parsing tokens themselves. Any identity header sent by the client is
 * removed first: only the gateway may set them.
 */
@Component
public class IdentityHeadersFilter implements GlobalFilter, Ordered {

    public static final String USER_EMAIL = "X-User-Email";
    public static final String USER_NAME = "X-User-Name";
    public static final String USER_ROLES = "X-User-Roles";
    private static final String LEGACY_ROLES = "X-Roles";

    @Override
    public Mono<Void> filter(ServerWebExchange exchange, GatewayFilterChain chain) {
        return exchange.getPrincipal()
                .filter(JwtAuthenticationToken.class::isInstance)
                .cast(JwtAuthenticationToken.class)
                .map(auth -> withHeaders(exchange.getRequest(), auth))
                .defaultIfEmpty(withHeaders(exchange.getRequest(), null))
                .flatMap(request -> chain.filter(exchange.mutate().request(request).build()));
    }

    /**
     * Copies the headers (the live Netty headers are read-only), drops client-supplied identity headers and
     * adds the ones taken from the token.
     */
    private static ServerHttpRequest withHeaders(ServerHttpRequest request, JwtAuthenticationToken auth) {
        HttpHeaders headers = new HttpHeaders();
        headers.putAll(request.getHeaders());
        headers.remove(USER_EMAIL);
        headers.remove(USER_NAME);
        headers.remove(USER_ROLES);
        headers.remove(LEGACY_ROLES);

        if (auth != null) {
            String email = auth.getToken().getClaimAsString("email");
            if (email != null) {
                headers.set(USER_EMAIL, email);
            }
            String name = auth.getToken().getClaimAsString("name");
            if (name != null) {
                headers.set(USER_NAME, name);
            }
            headers.set(USER_ROLES, auth.getAuthorities().stream()
                    .map(GrantedAuthority::getAuthority)
                    .map(role -> role.replaceFirst("^ROLE_", ""))
                    .collect(Collectors.joining(",")));
        }

        return new ServerHttpRequestDecorator(request) {
            @Override
            public HttpHeaders getHeaders() {
                return headers;
            }
        };
    }

    @Override
    public int getOrder() {
        return Ordered.HIGHEST_PRECEDENCE;
    }
}
