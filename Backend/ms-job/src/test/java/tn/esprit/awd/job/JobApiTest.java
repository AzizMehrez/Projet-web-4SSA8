package tn.esprit.awd.job;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import tn.esprit.awd.job.producer.JobProducer;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles({"h2", "test"})
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_EACH_TEST_METHOD)
class JobApiTest {

    @Autowired
    private MockMvc mvc;

    @MockBean
    private JobProducer producer;

    private void createCategory() throws Exception {
        mvc.perform(post("/api/categories").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Engineering\",\"description\":\"Software jobs\"}"))
                .andExpect(status().isCreated());
    }

    private String job(String name, boolean available) {
        return """
                {"name":"%s","description":"Spring Boot","available":%s,"date":"2026-12-18","categoryId":1}
                """.formatted(name, available);
    }

    @Test
    void createsJobAndPublishesNotification() throws Exception {
        createCategory();
        mvc.perform(post("/api/jobs").contentType(MediaType.APPLICATION_JSON).content(job("Backend Developer", true)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.category.name").value("Engineering"))
                .andExpect(jsonPath("$.available").value(true));

        verify(producer).envoyerNotification(contains("Backend Developer"));
    }

    @Test
    void filtersByAvailabilityAndTogglesIt() throws Exception {
        createCategory();
        mvc.perform(post("/api/jobs").contentType(MediaType.APPLICATION_JSON).content(job("Open role", true)));
        mvc.perform(post("/api/jobs").contentType(MediaType.APPLICATION_JSON).content(job("Closed role", false)));

        mvc.perform(get("/api/jobs").param("available", "true"))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].name").value("Open role"));

        mvc.perform(patch("/api/jobs/1/availability").param("available", "false"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.available").value(false));
        mvc.perform(get("/api/categories/1/jobs")).andExpect(jsonPath("$.length()").value(2));
    }

    @Test
    void rejectsUnknownCategoryAndInvalidPayload() throws Exception {
        mvc.perform(post("/api/jobs").contentType(MediaType.APPLICATION_JSON).content(job("Orphan", true)))
                .andExpect(status().isNotFound());
        mvc.perform(post("/api/jobs").contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail", containsString("name is required")));
    }

    @Test
    void refusesToDeleteCategoryThatStillHasJobs() throws Exception {
        createCategory();
        mvc.perform(post("/api/jobs").contentType(MediaType.APPLICATION_JSON).content(job("Backend Developer", true)));

        mvc.perform(delete("/api/categories/1")).andExpect(status().isConflict());
        mvc.perform(delete("/api/jobs/1")).andExpect(status().isNoContent());
        mvc.perform(delete("/api/categories/1")).andExpect(status().isNoContent());
    }
}
