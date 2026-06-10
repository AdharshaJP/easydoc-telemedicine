package com.easydoc.messaging;

import com.easydoc.model.Appointment;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.io.Serializable;
import java.time.Instant;
import java.time.LocalDateTime;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class AppointmentEvent implements Serializable {
    private Long appointmentId;
    private String patientEmail;
    private String patientName;
    private Long patientId;
    private String doctorName;
    private Long doctorId;
    private LocalDateTime slotStart;
    private String urgency;
    private String status;
    private Instant eventTime;
    private String meetingLink;

    public static AppointmentEvent of(Appointment a) {
        return AppointmentEvent.builder()
                .appointmentId(a.getId())
                .patientEmail(a.getPatient().getEmail())
                .patientName(a.getPatient().getFullName())
                .patientId(a.getPatient().getId())
                .doctorName(a.getDoctor().getFullName())
                .doctorId(a.getDoctor().getId())
                .slotStart(a.getSlot().getStartTime())
                .urgency(a.getUrgency().name())
                .status(a.getStatus().name())
                .eventTime(Instant.now())
                .meetingLink(a.getMeetingLink())
                .build();
    }
}
