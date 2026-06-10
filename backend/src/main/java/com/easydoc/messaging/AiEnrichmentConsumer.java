package com.easydoc.messaging;

import com.easydoc.config.RabbitMQConfig;
import com.easydoc.service.AppointmentService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

import java.util.Map;

@Component
@RequiredArgsConstructor
@Slf4j
public class AiEnrichmentConsumer {

    private final AppointmentService appointmentService;
    private final RestTemplate restTemplate;

    @Value("${ai.service.url}")
    private String aiServiceUrl;

    @RabbitListener(queues = RabbitMQConfig.AI_QUEUE)
    @Async
    public void enrichWithAi(AppointmentEvent event) {
        try {
            // Call FastAPI AI service for priority prediction
            String priorityUrl = aiServiceUrl + "/predict/priority";
            ResponseEntity<Map> priorityRes = restTemplate.postForEntity(
                priorityUrl,
                Map.of("urgency", event.getUrgency(), "patientName", event.getPatientName()),
                Map.class
            );
            int priorityScore = priorityRes.getBody() != null
                ? (int) priorityRes.getBody().getOrDefault("priority_score", 50)
                : 50;

            // Call FastAPI AI service for wait-time prediction
            String waitUrl = aiServiceUrl + "/predict/wait-time";
            ResponseEntity<Map> waitRes = restTemplate.postForEntity(
                waitUrl,
                Map.of("urgency", event.getUrgency(), "doctorId", event.getDoctorId()),
                Map.class
            );
            int waitMinutes = waitRes.getBody() != null
                ? (int) waitRes.getBody().getOrDefault("wait_minutes", 30)
                : 30;

            appointmentService.updateAiPredictions(
                event.getAppointmentId(), priorityScore, waitMinutes);
            log.info("AI enrichment complete for appointment {}: priority={} wait={}min",
                event.getAppointmentId(), priorityScore, waitMinutes);

        } catch (Exception e) {
            log.warn("AI enrichment failed for appointment {}: {}",
                event.getAppointmentId(), e.getMessage());
        }
    }
}
