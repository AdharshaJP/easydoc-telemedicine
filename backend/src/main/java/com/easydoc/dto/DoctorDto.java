package com.easydoc.dto;

import lombok.Builder;
import lombok.Data;

import java.time.LocalDateTime;

public class DoctorDto {

    @Data @Builder
    public static class RecommendationResponse {
        private Long   doctorId;
        private String doctorName;
        private String specialty;
        /** Fraction of today's slots already booked (0.0 – 1.0). */
        private double doctorLoad;
        /** Pending patients in queue right now. */
        private int    queueLength;
        /** Rough wait estimate in minutes. */
        private int    estimatedWaitMinutes;
        /** Start time of the earliest AVAILABLE slot, null if none today. */
        private LocalDateTime nextAvailableSlot;
        /** Slot ID to pass directly to the booking page. */
        private Long   nextAvailableSlotId;
    }
}
