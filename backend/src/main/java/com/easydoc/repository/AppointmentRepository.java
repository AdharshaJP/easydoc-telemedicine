package com.easydoc.repository;

import com.easydoc.model.Appointment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface AppointmentRepository extends JpaRepository<Appointment, Long> {

    List<Appointment> findByPatientIdOrderByCreatedAtDesc(Long patientId);

    List<Appointment> findByDoctorIdOrderByCreatedAtDesc(Long doctorId);

    List<Appointment> findByStatusOrderByCreatedAtDesc(Appointment.AppointmentStatus status);

    @Query("SELECT a FROM Appointment a WHERE a.patient.id = :patientId AND a.status = :status")
    List<Appointment> findByPatientIdAndStatus(Long patientId, Appointment.AppointmentStatus status);

    long countByStatus(Appointment.AppointmentStatus status);

    // ── Operational metrics queries ────────────────────────────────────────────

    @Query("SELECT COUNT(a) FROM Appointment a " +
           "WHERE a.doctor.id = :doctorId " +
           "AND a.slot.startTime >= :from AND a.slot.startTime < :to " +
           "AND a.status = :status")
    long countByDoctorIdAndSlotTimeBetweenAndStatus(
            @Param("doctorId") Long doctorId,
            @Param("from")     LocalDateTime from,
            @Param("to")       LocalDateTime to,
            @Param("status")   Appointment.AppointmentStatus status);

    @Query("SELECT COUNT(a) FROM Appointment a " +
           "WHERE a.doctor.id = :doctorId " +
           "AND a.slot.startTime >= :from AND a.slot.startTime < :to " +
           "AND a.status <> :excludeStatus")
    long countByDoctorIdAndSlotTimeBetweenExcludingStatus(
            @Param("doctorId")      Long doctorId,
            @Param("from")          LocalDateTime from,
            @Param("to")            LocalDateTime to,
            @Param("excludeStatus") Appointment.AppointmentStatus excludeStatus);

    @Query("SELECT COUNT(a) FROM Appointment a " +
           "WHERE a.doctor.id = :doctorId " +
           "AND a.slot.startTime >= :from AND a.slot.startTime < :to " +
           "AND a.urgency = :urgency " +
           "AND a.status <> :excludeStatus")
    long countByDoctorIdAndUrgencyAndSlotTimeBetweenExcludingStatus(
            @Param("doctorId")      Long doctorId,
            @Param("from")          LocalDateTime from,
            @Param("to")            LocalDateTime to,
            @Param("urgency")       Appointment.UrgencyLevel urgency,
            @Param("excludeStatus") Appointment.AppointmentStatus excludeStatus);
}
