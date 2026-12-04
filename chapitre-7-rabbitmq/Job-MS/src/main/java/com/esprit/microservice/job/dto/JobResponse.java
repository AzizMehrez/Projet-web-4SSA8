package com.esprit.microservice.job.dto;

import java.time.LocalDate;

public record JobResponse(
        Long id,
        String name,
        String description,
        boolean available,
        LocalDate date,
        Long categoryId,
        String categoryName
) {
}
