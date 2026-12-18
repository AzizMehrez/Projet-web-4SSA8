package tn.esprit.awd.gateway;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.reactive.AutoConfigureWebTestClient;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.test.web.reactive.server.SecurityMockServerConfigurers.JwtMutator;
import org.springframework.test.web.reactive.server.WebTestClient;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.reactive.server.SecurityMockServerConfigurers.mockJwt;

/**
 * Role-based access rules of the gateway. Downstream services are not running, so an allowed request ends
 * in 5xx (no instance) while a refused one stops at 401/403 before routing.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.config.import=",
        "spring.cloud.config.enabled=false",
        "eureka.client.enabled=false",
        "spring.cloud.discovery.enabled=false",
        "spring.cloud.gateway.discovery.locator.enabled=false"
})
@AutoConfigureWebTestClient
class SecurityRulesTest {

    @Autowired
    private WebTestClient client;

    private static JwtMutator as(String role) {
        return mockJwt().jwt(jwt -> jwt.claim("email", role.toLowerCase() + "@jobboard.local"))
                .authorities(new SimpleGrantedAuthority("ROLE_" + role));
    }

    private HttpStatus get(String path, JwtMutator user) {
        var spec = user == null ? client : client.mutateWith(user);
        return HttpStatus.valueOf(spec.get().uri(path).exchange().returnResult(String.class).getStatus().value());
    }

    private HttpStatus send(String method, String path, JwtMutator user) {
        var spec = user == null ? client : client.mutateWith(user);
        return HttpStatus.valueOf(spec.method(org.springframework.http.HttpMethod.valueOf(method)).uri(path)
                .exchange().returnResult(String.class).getStatus().value());
    }

    private static void allowed(HttpStatus status) {
        assertThat(status).isNotIn(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN);
    }

    @Test
    void jobBoardAndHealthArePublic() {
        allowed(get("/api/jobs", null));
        allowed(get("/api/categories", null));
        assertThat(get("/actuator/health", null)).isEqualTo(HttpStatus.OK);
        assertThat(get("/fallback/candidates", null)).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
    }

    @Test
    void recruitingDeskNeedsLogin() {
        assertThat(get("/api/candidates", null)).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(get("/api/applications", null)).isEqualTo(HttpStatus.UNAUTHORIZED);
        assertThat(send("POST", "/api/jobs", null)).isEqualTo(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void candidateSeesOnlyOwnData() {
        allowed(get("/api/candidates/me", as("CANDIDATE")));
        allowed(get("/api/applications/me", as("CANDIDATE")));
        assertThat(get("/api/candidates", as("CANDIDATE"))).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(get("/api/applications", as("CANDIDATE"))).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(get("/api/interviews", as("CANDIDATE"))).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(send("POST", "/api/jobs", as("CANDIDATE"))).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(get("/ms-application/api/applications", as("CANDIDATE"))).isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void recruiterRunsTheDeskButCannotDelete() {
        allowed(get("/api/candidates", as("RECRUITER")));
        allowed(send("PATCH", "/api/applications/1", as("RECRUITER")));
        allowed(send("POST", "/api/interviews", as("RECRUITER")));
        allowed(get("/api/notifications", as("RECRUITER")));
        assertThat(send("DELETE", "/api/jobs/1", as("RECRUITER"))).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(send("POST", "/api/notifications/test", as("RECRUITER"))).isEqualTo(HttpStatus.FORBIDDEN);
        assertThat(get("/api/candidates/me", as("RECRUITER"))).isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void adminCanDoEverythingOnTheDesk() {
        allowed(send("DELETE", "/api/jobs/1", as("ADMIN")));
        allowed(send("POST", "/api/notifications/test", as("ADMIN")));
        allowed(get("/api/interviews", as("ADMIN")));
    }
}
