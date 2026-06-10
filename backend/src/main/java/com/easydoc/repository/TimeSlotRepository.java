package com.easydoc.repository;

import com.easydoc.model.TimeSlot;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import org.springframework.data.domain.Pageable;

import java.time.LocalDateTime;
import java.util.List;

public interface TimeSlotRepository extends JpaRepository<TimeSlot, Long> {

    List<TimeSlot> findByDoctorIdAndStatus(Long doctorId, TimeSlot.SlotStatus status);

    List<TimeSlot> findByStatus(TimeSlot.SlotStatus status);

    /** Returns all slots for a day — all statuses so BLOCKED shows as break in patient view. */
    @Query("SELECT s FROM TimeSlot s WHERE s.doctor.id = :doctorId " +
           "AND s.startTime >= :from AND s.startTime < :to " +
           "ORDER BY s.startTime ASC")
    List<TimeSlot> findSlotsForDay(Long doctorId, LocalDateTime from, LocalDateTime to);

    /** Used only to decide whether to auto-generate a day's slots. */
    boolean existsByDoctorIdAndStartTimeBetween(Long doctorId, LocalDateTime from, LocalDateTime to);

    boolean existsByDoctorIdAndStartTimeAndStatus(Long doctorId, LocalDateTime startTime,
                                                   TimeSlot.SlotStatus status);

    boolean existsByDoctorIdAndStartTime(Long doctorId, LocalDateTime startTime);

    /** Earliest slots with a given status for a doctor after a given time — used for recommendation. */
    @Query("SELECT s FROM TimeSlot s WHERE s.doctor.id = :doctorId " +
           "AND s.status = :status " +
           "AND s.startTime > :after ORDER BY s.startTime ASC")
    List<TimeSlot> findAvailableAfter(@Param("doctorId") Long doctorId,
                                       @Param("after") LocalDateTime after,
                                       @Param("status") TimeSlot.SlotStatus status,
                                       Pageable pageable);

    /** Acquires a DB row lock for the duration of the calling transaction. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM TimeSlot s WHERE s.id = :id")
    Optional<TimeSlot> findByIdForUpdate(@Param("id") Long id);

    @Modifying(flushAutomatically = true)
    @Query(value = "UPDATE time_slots SET status = 'AVAILABLE' WHERE id = :slotId", nativeQuery = true)
    void markAvailable(@Param("slotId") Long slotId);

    // ── Operational metrics ────────────────────────────────────────────────────

    @Query("SELECT COUNT(s) FROM TimeSlot s " +
           "WHERE s.doctor.id = :doctorId " +
           "AND s.startTime >= :from AND s.startTime < :to")
    long countByDoctorIdAndStartTimeBetween(
            @Param("doctorId") Long doctorId,
            @Param("from")     LocalDateTime from,
            @Param("to")       LocalDateTime to);

    // ── Doctor schedule view (all statuses including BLOCKED, ordered) ─────────

    @Query("SELECT s FROM TimeSlot s " +
           "WHERE s.doctor.id = :doctorId " +
           "AND s.startTime >= :from AND s.startTime < :to " +
           "ORDER BY s.startTime ASC")
    List<TimeSlot> findByDoctorIdAndPeriod(
            @Param("doctorId") Long doctorId,
            @Param("from")     LocalDateTime from,
            @Param("to")       LocalDateTime to);
}
