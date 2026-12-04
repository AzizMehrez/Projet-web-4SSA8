package com.esprit.microservice.job.mapper;

import com.esprit.microservice.job.dto.JobRequest;
import com.esprit.microservice.job.dto.JobResponse;
import com.esprit.microservice.job.entity.Category;
import com.esprit.microservice.job.entity.Job;

public final class JobMapper {

    private JobMapper() {
    }

    public static void updateEntity(Job job, JobRequest request, Category category) {
        job.setName(request.name());
        job.setDescription(request.description());
        job.setAvailable(request.available());
        job.setDate(request.date());
        job.setCategory(category);
    }

    public static JobResponse toResponse(Job job) {
        return new JobResponse(
                job.getId(),
                job.getName(),
                job.getDescription(),
                job.isAvailable(),
                job.getDate(),
                job.getCategory() != null ? job.getCategory().getId() : null,
                job.getCategory() != null ? job.getCategory().getName() : null
        );
    }
}
