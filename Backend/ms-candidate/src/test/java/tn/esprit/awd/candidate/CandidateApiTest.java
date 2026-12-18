package tn.esprit.awd.candidate;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles({"h2", "test"})
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_EACH_TEST_METHOD)
class CandidateApiTest {

    @Autowired
    private MockMvc mvc;

    private static final String SAMI = """
            {"firstname":"Sami","lastname":"Ben Ali","email":"sami@example.com",
             "address":{"street":"Rue de Carthage","houseNumber":"12","zipCode":"1000"}}
            """;

    @Test
    void createsAndReadsCandidateWithAddress() throws Exception {
        mvc.perform(post("/api/candidates").contentType(MediaType.APPLICATION_JSON).content(SAMI))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", containsString("/api/candidates/1")))
                .andExpect(jsonPath("$.email").value("sami@example.com"))
                .andExpect(jsonPath("$.address.zipCode").value("1000"));

        mvc.perform(get("/api/candidates/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstname").value("Sami"));
        mvc.perform(get("/api/candidates")).andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void rejectsDuplicateEmailWithConflict() throws Exception {
        mvc.perform(post("/api/candidates").contentType(MediaType.APPLICATION_JSON).content(SAMI))
                .andExpect(status().isCreated());
        mvc.perform(post("/api/candidates").contentType(MediaType.APPLICATION_JSON)
                        .content(SAMI.replace("Sami", "Other")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail", containsString("already exists")));
    }

    @Test
    void rejectsInvalidPayloadWithProblemDetail() throws Exception {
        mvc.perform(post("/api/candidates").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"firstname\":\"\",\"lastname\":\"X\",\"email\":\"not-an-email\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail", containsString("firstname is required")))
                .andExpect(jsonPath("$.detail", containsString("email must be a valid email address")));
    }

    @Test
    void signedInCandidateManagesOwnProfile() throws Exception {
        mvc.perform(get("/api/candidates/me").header("X-User-Email", "sami@example.com"))
                .andExpect(status().isNotFound());

        // The e-mail always comes from the gateway header, never from the body.
        mvc.perform(put("/api/candidates/me").header("X-User-Email", "sami@example.com")
                        .contentType(MediaType.APPLICATION_JSON).content(SAMI.replace("sami@example.com", "other@x.tn")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("sami@example.com"));

        mvc.perform(put("/api/candidates/me").header("X-User-Email", "sami@example.com")
                        .contentType(MediaType.APPLICATION_JSON).content(SAMI.replace("Sami", "Samir")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstname").value("Samir"));

        mvc.perform(get("/api/candidates/me").header("X-User-Email", "SAMI@example.com"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.firstname").value("Samir"));
        mvc.perform(get("/api/candidates/by-email").param("email", "sami@example.com"))
                .andExpect(jsonPath("$.id").value(1));
        mvc.perform(get("/api/candidates")).andExpect(jsonPath("$.length()").value(1));
    }

    @Test
    void ownProfileNeedsTheGatewayIdentity() throws Exception {
        mvc.perform(get("/api/candidates/me")).andExpect(status().isUnauthorized());
    }

    @Test
    void updatesAndDeletesCandidate() throws Exception {
        mvc.perform(post("/api/candidates").contentType(MediaType.APPLICATION_JSON).content(SAMI))
                .andExpect(status().isCreated());
        mvc.perform(put("/api/candidates/1").contentType(MediaType.APPLICATION_JSON)
                        .content(SAMI.replace("Rue de Carthage", "Avenue Habib Bourguiba")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.address.street").value("Avenue Habib Bourguiba"));

        mvc.perform(delete("/api/candidates/1")).andExpect(status().isNoContent());
        mvc.perform(get("/api/candidates/1"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("Candidate not found: 1"));
    }
}
