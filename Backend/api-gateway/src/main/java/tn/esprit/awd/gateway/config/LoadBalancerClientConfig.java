package tn.esprit.awd.gateway.config;

import org.springframework.cloud.loadbalancer.annotation.LoadBalancerClient;
import org.springframework.context.annotation.Configuration;

@Configuration
@LoadBalancerClient(name = "ms-candidate", configuration = MsCandidateLoadBalancerConfig.class)
public class LoadBalancerClientConfig {
}
