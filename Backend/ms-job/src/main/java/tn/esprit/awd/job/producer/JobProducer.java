package tn.esprit.awd.job.producer;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;

@Service
public class JobProducer {

    private static final Logger log = LoggerFactory.getLogger(JobProducer.class);

    private final ObjectProvider<RabbitTemplate> rabbitTemplate;

    public JobProducer(ObjectProvider<RabbitTemplate> rabbitTemplate) {
        this.rabbitTemplate = rabbitTemplate;
    }

    public void envoyerNotification(String message) {
        RabbitTemplate template = rabbitTemplate.getIfAvailable();
        if (template == null) {
            log.warn("RabbitMQ unavailable — skipping notification: {}", message);
            return;
        }
        try {
            template.convertAndSend("jobQueue", message);
            log.info("Notification envoyée à RabbitMQ : {}", message);
        } catch (Exception ex) {
            log.warn("RabbitMQ publish failed ({}) — notification dropped: {}", ex.getMessage(), message);
        }
    }
}
