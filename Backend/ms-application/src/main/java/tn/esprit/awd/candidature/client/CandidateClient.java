package tn.esprit.awd.candidature.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;

@FeignClient(name = "ms-candidate", url = "${application.clients.candidate-url:}")
public interface CandidateClient {
    @GetMapping("/api/candidates/{id}")
    Candidate get(@PathVariable("id") Long id);

    @GetMapping("/api/candidates/by-email")
    Profile byEmail(@RequestParam("email") String email);

    /** Just enough of a candidate to know who the signed-in user is. */
    record Profile(Long id, String email) {
    }

    record Candidate(String firstname, String lastname, String email) {
        public String fullName() {
            return firstname + " " + lastname;
        }
    }
}
