package com.esprit.microservice.job.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

public record JobRequest(
        @NotBlank String name,
        String description,
        boolean available,
        LocalDate date,
        @NotNull Long categoryId
) {
}
