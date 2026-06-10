package com.easydoc.repository;

import com.easydoc.model.Doctor;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface DoctorRepository extends JpaRepository<Doctor, Long> {
    Optional<Doctor> findByUserId(Long userId);
    List<Doctor> findByAvailableTrue();

    @Query("SELECT d FROM Doctor d WHERE d.specialty = :specialty AND d.available = true")
    List<Doctor> findBySpecialtyAndAvailable(String specialty);

    @Query("SELECT d FROM Doctor d WHERE d.user.email = :email")
    Optional<Doctor> findByUserEmail(@Param("email") String email);

    /** Returns available doctors who do NOT have a BOOKED slot overlapping with now. */
    @Query(value = "SELECT d.* FROM doctors d WHERE d.available = true " +
                   "AND NOT EXISTS (" +
                   "  SELECT 1 FROM time_slots s " +
                   "  WHERE s.doctor_id = d.id AND s.status = 'BOOKED' " +
                   "  AND s.start_time <= :now AND s.end_time > :now" +
                   ")",
           nativeQuery = true)
    List<Doctor> findAvailableDoctorsNotBookedAt(@Param("now") LocalDateTime now);

    /** Same as above but filtered by specialty. */
    @Query(value = "SELECT d.* FROM doctors d WHERE d.available = true AND d.specialty = :specialty " +
                   "AND NOT EXISTS (" +
                   "  SELECT 1 FROM time_slots s " +
                   "  WHERE s.doctor_id = d.id AND s.status = 'BOOKED' " +
                   "  AND s.start_time <= :now AND s.end_time > :now" +
                   ")",
           nativeQuery = true)
    List<Doctor> findAvailableBySpecialtyNotBookedAt(@Param("specialty") String specialty,
                                                     @Param("now") LocalDateTime now);
}
