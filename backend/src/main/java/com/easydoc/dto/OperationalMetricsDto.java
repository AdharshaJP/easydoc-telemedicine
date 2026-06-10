package com.easydoc.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

/**
 * Live scheduling metrics for a doctor, used by the AI service to produce
 * context-aware wait-time and congestion predictions.
 *
 * Fields align directly with the AI service's WaitTimeRequest / CongestionRequest schemas.
 */
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class OperationalMetricsDto {

    /** Pending appointments in the doctor's queue today. */
    private int queueLength;

    /** Confirmed / in-progress consultations right now. */
    private int activeConsultations;

    /** Booked fraction of today's total slot capacity (0.0 – 1.0). */
    private double doctorLoad;

    /** Assumed average consultation duration in minutes (fixed 20 min default). */
    private int avgConsultationDuration;

    /** Active emergency appointments today (any non-cancelled status). */
    private int emergencyCount;

    /**
     * Doctor availability fraction derived from doctorLoad: 1 − doctorLoad.
     * Convenience field — the AI congestion endpoint expects doctor_availability.
     */
    public double getDoctorAvailability() {
        return Math.max(0.0, Math.round((1.0 - doctorLoad) * 100.0) / 100.0);
    }
}
