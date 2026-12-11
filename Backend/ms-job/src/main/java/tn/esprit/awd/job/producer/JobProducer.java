package tn.esprit.awd.job.producer;

import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;

@Service
public class JobProducer {

    private final ObjectProvider<RabbitTemplate> rabbitTemplate;

    public JobProducer(ObjectProvider<RabbitTemplate> rabbitTemplate) {
        this.rabbitTemplate = rabbitTemplate;
    }

    public void envoyerNotification(String message) {
        RabbitTemplate template = rabbitTemplate.getIfAvailable();
        if (template == null) {
            System.out.println("RabbitMQ unavailable — skip notification: " + message);
            return;
        }
        try {
            template.convertAndSend("jobQueue", message);
            System.out.println("Notification envoyée à RabbitMQ : " + message);
        } catch (Exception ex) {
            System.out.println("RabbitMQ publish failed — " + ex.getMessage() + " | " + message);
        }
    }
}
