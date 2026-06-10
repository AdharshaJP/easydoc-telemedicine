package com.easydoc.service;

import com.easydoc.dto.OperationalMetricsDto;
import com.easydoc.model.Appointment;
import com.easydoc.repository.AppointmentRepository;
import com.easydoc.repository.TimeSlotRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class OperationalMetricsService {

    private final AppointmentRepository appointmentRepo;
    private final TimeSlotRepository    slotRepo;

    private static final int DEFAULT_AVG_DURATION_MINUTES = 20;

    /**
     * Computes live scheduling metrics for a doctor on today's date.
     *
     * queueLength          — PENDING appointments (patients waiting to be seen)
     * activeConsultations  — CONFIRMED appointments (currently in progress)
     * doctorLoad           — (non-cancelled appointments) / (total slots today)
     * avgConsultationDuration — fixed 20 min; no historical data to compute from
     * emergencyCount       — non-cancelled EMERGENCY appointments today
     */
    public OperationalMetricsDto getMetrics(Long doctorId) {
        LocalDateTime from = LocalDate.now().atStartOfDay();
        LocalDateTime to   = from.plusDays(1);

        long queueLength = appointmentRepo.countByDoctorIdAndSlotTimeBetweenAndStatus(
                doctorId, from, to, Appointment.AppointmentStatus.PENDING);

        long activeConsultations = appointmentRepo.countByDoctorIdAndSlotTimeBetweenAndStatus(
                doctorId, from, to, Appointment.AppointmentStatus.CONFIRMED);

        long activeAppointments = appointmentRepo.countByDoctorIdAndSlotTimeBetweenExcludingStatus(
                doctorId, from, to, Appointment.AppointmentStatus.CANCELLED);

        long totalSlots = slotRepo.countByDoctorIdAndStartTimeBetween(doctorId, from, to);

        double doctorLoad = (totalSlots > 0)
                ? Math.min(1.0, (double) activeAppointments / totalSlots)
                : 0.0;

        long emergencyCount = appointmentRepo.countByDoctorIdAndUrgencyAndSlotTimeBetweenExcludingStatus(
                doctorId, from, to,
                Appointment.UrgencyLevel.EMERGENCY,
                Appointment.AppointmentStatus.CANCELLED);

        return OperationalMetricsDto.builder()
                .queueLength((int) queueLength)
                .activeConsultations((int) activeConsultations)
                .doctorLoad(Math.round(doctorLoad * 100.0) / 100.0)
                .avgConsultationDuration(DEFAULT_AVG_DURATION_MINUTES)
                .emergencyCount((int) emergencyCount)
                .build();
    }
}
