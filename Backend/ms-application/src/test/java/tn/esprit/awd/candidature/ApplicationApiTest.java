package tn.esprit.awd.candidature;

import feign.FeignException;
import feign.Request;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import tn.esprit.awd.candidature.client.CandidateClient;
import tn.esprit.awd.candidature.client.JobClient;
import tn.esprit.awd.candidature.repository.ApplicationEventRepository;

import java.nio.charset.StandardCharsets;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Application workflow with ms-candidate / ms-job replaced by mocked Feign clients:
 * cross-service validation, duplicate protection, status changes and outbox events.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles({"h2", "test"})
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_EACH_TEST_METHOD)
class ApplicationApiTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private ApplicationEventRepository outbox;

    @MockBean
    private CandidateClient candidates;

    @MockBean
    private JobClient jobs;

    private static final String APPLY = "{\"candidateId\":1,\"jobId\":1,\"motivation\":\"Motivated\"}";

    @BeforeEach
    void knownCandidateAndOpenJob() {
        when(candidates.get(1L)).thenReturn(new CandidateClient.Candidate("Sami", "Ben Ali", "sami@example.com"));
        when(jobs.get(1L)).thenReturn(new JobClient.Job("Backend Developer", true));
    }

    @Test
    void createsApplicationAndQueuesCreatedEvent() throws Exception {
        mvc.perform(post("/api/applications").contentType(MediaType.APPLICATION_JSON).content(APPLY))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("SUBMITTED"));

        assertThat(outbox.findAll()).singleElement().satisfies(event -> {
            assertThat(event.getRoutingKey()).isEqualTo("application.created");
            assertThat(event.getPayload()).contains("\"jobTitle\":\"Backend Developer\"", "sami@example.com");
        });
    }

    @Test
    void rejectsDuplicateApplication() throws Exception {
        mvc.perform(post("/api/applications").contentType(MediaType.APPLICATION_JSON).content(APPLY))
                .andExpect(status().isCreated());
        mvc.perform(post("/api/applications").contentType(MediaType.APPLICATION_JSON).content(APPLY))
                .andExpect(status().isConflict());
    }

    @Test
    void rejectsClosedJob() throws Exception {
        when(jobs.get(1L)).thenReturn(new JobClient.Job("Backend Developer", false));
        mvc.perform(post("/api/applications").contentType(MediaType.APPLICATION_JSON).content(APPLY))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("Job is closed for applications"));
    }

    @Test
    void returnsNotFoundForUnknownCandidate() throws Exception {
        var request = Request.create(Request.HttpMethod.GET, "/api/candidates/99", Map.of(), null,
                StandardCharsets.UTF_8, null);
        when(candidates.get(99L)).thenThrow(new FeignException.NotFound("missing", request, null, Map.of()));

        mvc.perform(post("/api/applications").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"candidateId\":99,\"jobId\":1}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("Candidate 99 was not found"));
    }

    @Test
    void returnsServiceUnavailableWhenCandidateServiceIsDown() throws Exception {
        when(candidates.get(1L)).thenThrow(new IllegalStateException("connection refused"));

        mvc.perform(post("/api/applications").contentType(MediaType.APPLICATION_JSON).content(APPLY))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.detail", containsString("ms-candidate is unavailable")));
    }

    @Test
    void changesStatusAndQueuesStatusEvent() throws Exception {
        mvc.perform(post("/api/applications").contentType(MediaType.APPLICATION_JSON).content(APPLY));

        mvc.perform(patch("/api/applications/1").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"SHORTLISTED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SHORTLISTED"));

        assertThat(outbox.findAll()).extracting("routingKey")
                .containsExactly("application.created", "application.status.changed");
        mvc.perform(get("/api/applications").param("candidateId", "1"))
                .andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void signedInCandidateAppliesFollowsAndWithdraws() throws Exception {
        when(candidates.byEmail("sami@example.com")).thenReturn(new CandidateClient.Profile(1L, "sami@example.com"));

        mvc.perform(get("/api/applications/me").header("X-User-Email", "sami@example.com"))
                .andExpect(jsonPath("$.length()").value(0));
        mvc.perform(post("/api/applications/me").header("X-User-Email", "sami@example.com")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"jobId\":1,\"motivation\":\"Hi\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.candidateId").value(1))
                .andExpect(header().string("Location", containsString("/api/applications/1")));
        mvc.perform(get("/api/applications/me").header("X-User-Email", "sami@example.com"))
                .andExpect(jsonPath("$[0].status").value("SUBMITTED"));

        mvc.perform(patch("/api/applications/me/1/withdraw").header("X-User-Email", "sami@example.com"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("WITHDRAWN"));
    }

    @Test
    void candidateCannotTouchSomeoneElsesApplication() throws Exception {
        mvc.perform(post("/api/applications").contentType(MediaType.APPLICATION_JSON).content(APPLY));
        when(candidates.byEmail("intruder@example.com"))
                .thenReturn(new CandidateClient.Profile(2L, "intruder@example.com"));

        mvc.perform(patch("/api/applications/me/1/withdraw").header("X-User-Email", "intruder@example.com"))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/applications/me").header("X-User-Email", "intruder@example.com"))
                .andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void applyingNeedsAProfileAndAnIdentity() throws Exception {
        var request = Request.create(Request.HttpMethod.GET, "/api/candidates/by-email", Map.of(), null,
                StandardCharsets.UTF_8, null);
        when(candidates.byEmail("new@example.com"))
                .thenThrow(new FeignException.NotFound("missing", request, null, Map.of()));

        mvc.perform(post("/api/applications/me").header("X-User-Email", "new@example.com")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"jobId\":1}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("Create your candidate profile before applying"));
        mvc.perform(get("/api/applications/me")).andExpect(status().isUnauthorized());
    }

    @Test
    void validatesRequestBody() throws Exception {
        mvc.perform(post("/api/applications").contentType(MediaType.APPLICATION_JSON).content("{\"jobId\":-1}"))
                .andExpect(status().isBadRequest());
    }
}
