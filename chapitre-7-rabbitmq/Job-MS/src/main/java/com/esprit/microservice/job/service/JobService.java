package com.esprit.microservice.job.service;

import com.esprit.microservice.job.dto.JobRequest;
import com.esprit.microservice.job.dto.JobResponse;
import com.esprit.microservice.job.entity.Job;
import com.esprit.microservice.job.mapper.JobMapper;
import com.esprit.microservice.job.producer.JobProducer;
import com.esprit.microservice.job.repository.JobRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class JobService {

    private final JobRepository jobRepository;
    private final CategoryService categoryService;
    private final JobProducer jobProducer;

    public JobService(JobRepository jobRepository, CategoryService categoryService, JobProducer jobProducer) {
        this.jobRepository = jobRepository;
        this.categoryService = categoryService;
        this.jobProducer = jobProducer;
    }

    @Transactional
    public JobResponse create(JobRequest request) {
        // 1. Création de l'entité
        Job job = new Job();

        // 2. Mapping et association à la catégorie existante
        JobMapper.updateEntity(
                job,
                request,
                categoryService.getCategory(request.categoryId())
        );

        // 3. Sauvegarde en MySQL
        Job savedJob = jobRepository.save(job);

        // 4. Construction d'un message simple
        String message = "Nouvelle offre disponible : " + savedJob.getName();

        // 5. Publication asynchrone dans RabbitMQ
        jobProducer.envoyerNotification(message);

        // 6. Réponse REST habituelle
        return JobMapper.toResponse(savedJob);
    }

    @Transactional(readOnly = true)
    public List<JobResponse> findAll() {
        return jobRepository.findAll().stream().map(JobMapper::toResponse).toList();
    }
}
