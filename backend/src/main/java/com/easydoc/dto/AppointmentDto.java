package com.easydoc.dto;

import com.easydoc.model.Appointment;
import jakarta.validation.constraints.NotNull;
import lombok.Builder;
import lombok.Data;

import java.time.Instant;
import java.time.LocalDateTime;

public class AppointmentDto {

    @Data
    public static class BookRequest {
        @NotNull
        private Long doctorId;

        @NotNull
        private Long slotId;

        @NotNull
        private Appointment.UrgencyLevel urgency;

        private String notes;
    }

    @Data @Builder
    public static class AppointmentResponse {
        private Long id;
        private Long doctorId;
        private String patientName;
        private String doctorName;
        private String doctorSpecialty;
        private LocalDateTime slotStart;
        private LocalDateTime slotEnd;
        private Appointment.UrgencyLevel urgency;
        private Appointment.AppointmentStatus status;
        private Integer predictedWaitMinutes;
        private Integer aiPriorityScore;
        private String notes;
        private String meetingLink;
        private Instant createdAt;
    }

    @Data
    public static class EmergencyBookRequest {
        @NotNull
        private Long doctorId;
        private String symptoms;
        private Integer urgencyScore;
        private String specialist;
        private String priorityLevel;
    }

    @Data @Builder
    public static class SlotResponse {
        private Long id;
        private LocalDateTime startTime;
        private LocalDateTime endTime;
        private String status;
        private Long expiresAtMs; // non-null only when status=RESERVED
    }
}
