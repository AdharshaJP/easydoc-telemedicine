package com.easydoc.messaging;

import com.easydoc.config.RabbitMQConfig;
import com.easydoc.model.Notification;
import com.easydoc.model.User;
import com.easydoc.repository.NotificationRepository;
import com.easydoc.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
@Slf4j
public class NotificationConsumer {

    private final NotificationRepository notifRepo;
    private final UserRepository userRepo;
    private final SimpMessagingTemplate ws;

    @RabbitListener(queues = RabbitMQConfig.NOTIF_QUEUE)
    public void handleAppointmentEvent(AppointmentEvent event) {
        String title;
        String message;
        Notification.NotificationType type;

        switch (event.getStatus()) {
            case "CONFIRMED" -> {
                title   = "Appointment Confirmed";
                String linkPart = event.getMeetingLink() != null
                        ? " Join at: " + event.getMeetingLink()
                        : "";
                message = String.format("Your appointment with %s on %s has been confirmed.%s",
                        event.getDoctorName(), event.getSlotStart(), linkPart);
                type    = Notification.NotificationType.APPOINTMENT_BOOKED;
            }
            case "CANCELLED" -> {
                title   = "Appointment Cancelled";
                message = String.format("Your appointment with %s on %s has been cancelled.",
                        event.getDoctorName(), event.getSlotStart());
                type    = Notification.NotificationType.APPOINTMENT_CANCELLED;
            }
            default -> {
                title   = "Appointment Update";
                message = "Your appointment status has been updated to " + event.getStatus();
                type    = Notification.NotificationType.SYSTEM;
            }
        }

        userRepo.findById(event.getPatientId()).ifPresent(patient -> {
            Notification notif = Notification.builder()
                    .user(patient)
                    .title(title)
                    .message(message)
                    .type(type)
                    .build();
            notifRepo.save(notif);

            // Push to WebSocket user channel
            ws.convertAndSendToUser(
                patient.getEmail(),
                "/notifications",
                java.util.Map.of(
                    "title", title,
                    "message", message,
                    "type", type.name()
                )
            );
            log.info("Notification sent to user {}: {}", patient.getEmail(), title);
        });
    }
}
