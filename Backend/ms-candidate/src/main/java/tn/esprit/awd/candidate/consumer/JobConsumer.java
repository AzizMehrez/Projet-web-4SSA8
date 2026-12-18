package tn.esprit.awd.candidate.consumer;

import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import tn.esprit.awd.candidate.config.RabbitMQConfig;

@Service
@Profile("!docker")
public class JobConsumer {

    @RabbitListener(queues = RabbitMQConfig.JOB_QUEUE)
    public void recevoirNotification(String message) {
        System.out.println("===========================");
        System.out.println("    NOUVELLE NOTIFICATION   ");
        System.out.println("===========================");
        System.out.println(message);
        System.out.println("===========================");
    }
}
