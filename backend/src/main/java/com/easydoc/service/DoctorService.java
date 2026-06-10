package com.easydoc.service;

import com.easydoc.dto.AppointmentDto;
import com.easydoc.dto.DoctorDto;
import com.easydoc.dto.OperationalMetricsDto;
import com.easydoc.model.Doctor;
import com.easydoc.model.TimeSlot;
import com.easydoc.repository.DoctorRepository;
import com.easydoc.repository.TimeSlotRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.TimeUnit;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class DoctorService {

    private final DoctorRepository doctorRepo;
    private final TimeSlotRepository slotRepo;
    private final StringRedisTemplate redis;
    private final SimpMessagingTemplate ws;
    private final OperationalMetricsService metricsService;

    public List<Doctor> getAvailableDoctors() {
        return doctorRepo.findByAvailableTrue();
    }

    public List<Doctor> getDoctorsBySpecialty(String specialty) {
        return doctorRepo.findBySpecialtyAndAvailable(specialty);
    }

    /** Returns doctors who are available and not currently in a booked appointment. */
    public List<Doctor> getAvailableDoctorsNow() {
        return doctorRepo.findAvailableDoctorsNotBookedAt(LocalDateTime.now());
    }

    /** Same as above but restricted to a specialty; falls back to all available if none match. */
    public List<Doctor> getAvailableDoctorsBySpecialtyNow(String specialty) {
        List<Doctor> docs = doctorRepo.findAvailableBySpecialtyNotBookedAt(specialty, LocalDateTime.now());
        return docs.isEmpty()
                ? doctorRepo.findAvailableDoctorsNotBookedAt(LocalDateTime.now())
                : docs;
    }

    public Doctor getMyProfile(String email) {
        return doctorRepo.findByUserEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("Doctor profile not found."));
    }

    @Transactional
    public Doctor updateDoctorProfile(String email, String specialty) {
        Doctor doctor = getMyProfile(email);
        if (specialty != null && !specialty.isBlank()) {
            doctor.setSpecialty(specialty);
        }
        return doctorRepo.save(doctor);
    }

    @Transactional
    public Doctor updateAvailability(String email, boolean available) {
        Doctor doctor = getMyProfile(email);
        doctor.setAvailable(available);
        Doctor saved = doctorRepo.save(doctor);
        try {
            ws.convertAndSend("/topic/slots/" + doctor.getId(),
                    Map.of("doctorId", doctor.getId(), "available", available));
        } catch (Exception e) {
            log.warn("WebSocket send failed: {}", e.getMessage());
        }
        return saved;
    }

    public List<AppointmentDto.SlotResponse> getAvailableSlots(Long doctorId, LocalDate date) {
        LocalDateTime from = date.atStartOfDay();
        LocalDateTime to   = date.plusDays(1).atStartOfDay();

        if (!slotRepo.existsByDoctorIdAndStartTimeBetween(doctorId, from, to)) {
            generateDailySlots(doctorId, date);
        }

        List<TimeSlot> slots = slotRepo.findSlotsForDay(doctorId, from, to);
        return slots.stream().map(s -> toSlotResponse(s, true)).collect(Collectors.toList());
    }

    /** Returns ALL slots (including BLOCKED) for a doctor's week view. */
    public List<AppointmentDto.SlotResponse> getSlotsForWeek(String email, LocalDate weekStart) {
        Doctor doctor = getMyProfile(email);
        Long doctorId = doctor.getId();

        // Ensure slots exist for every day of the week
        for (int i = 0; i < 7; i++) {
            LocalDate day = weekStart.plusDays(i);
            LocalDateTime from = day.atStartOfDay();
            LocalDateTime to   = day.plusDays(1).atStartOfDay();
            if (!slotRepo.existsByDoctorIdAndStartTimeBetween(doctorId, from, to)) {
                generateDailySlots(doctorId, day);
            }
        }

        LocalDateTime from = weekStart.atStartOfDay();
        LocalDateTime to   = weekStart.plusDays(7).atStartOfDay();
        return slotRepo.findByDoctorIdAndPeriod(doctorId, from, to)
                .stream()
                .map(s -> toSlotResponse(s, false))
                .collect(Collectors.toList());
    }

    /** Doctor can mark a slot BLOCKED (break) or AVAILABLE. Broadcasts WS update. */
    @Transactional
    public AppointmentDto.SlotResponse updateSlotStatus(Long slotId, String newStatus, String doctorEmail) {
        Doctor doctor = getMyProfile(doctorEmail);
        TimeSlot slot = slotRepo.findById(slotId)
                .orElseThrow(() -> new IllegalArgumentException("Slot not found."));

        if (!slot.getDoctor().getId().equals(doctor.getId())) {
            throw new SecurityException("This slot does not belong to your schedule.");
        }

        TimeSlot.SlotStatus status = TimeSlot.SlotStatus.valueOf(newStatus.toUpperCase());
        if (status == TimeSlot.SlotStatus.BOOKED || status == TimeSlot.SlotStatus.RESERVED) {
            throw new IllegalArgumentException("Doctors can only set slots to AVAILABLE or BLOCKED.");
        }
        slot.setStatus(status);
        slotRepo.save(slot);

        try {
            ws.convertAndSend("/topic/slots/" + doctor.getId(), Map.of(
                "slotId", slot.getId(),
                "status", status.name()
            ));
        } catch (Exception e) {
            log.warn("WebSocket send failed: {}", e.getMessage());
        }

        return toSlotResponse(slot, false);
    }

    /** Generates 18 half-hour slots per day (09:00–17:30) for a doctor. */
    public void generateDailySlots(Long doctorId, LocalDate date) {
        Doctor doctor = doctorRepo.findById(doctorId)
                .orElseThrow(() -> new IllegalArgumentException("Doctor not found."));
        List<TimeSlot> slots = new ArrayList<>();
        LocalTime cursor = LocalTime.of(9, 0);
        LocalTime end    = LocalTime.of(18, 0); // exclusive upper bound
        while (cursor.isBefore(end)) {
            LocalDateTime start = LocalDateTime.of(date, cursor);
            if (!slotRepo.existsByDoctorIdAndStartTime(doctorId, start)) {
                slots.add(TimeSlot.builder()
                        .doctor(doctor)
                        .startTime(start)
                        .endTime(start.plusMinutes(30))
                        .status(TimeSlot.SlotStatus.AVAILABLE)
                        .build());
            }
            cursor = cursor.plusMinutes(30);
        }
        slotRepo.saveAll(slots);
    }

    /**
     * Returns the best-fit doctor for a given specialty: lowest combined load+queue score,
     * with next available slot info. Falls back to all available doctors if specialty yields none.
     */
    public DoctorDto.RecommendationResponse recommendDoctor(String specialty) {
        List<Doctor> candidates = (specialty != null && !specialty.isBlank())
                ? doctorRepo.findBySpecialtyAndAvailable(specialty)
                : List.of();
        if (candidates.isEmpty()) {
            candidates = doctorRepo.findByAvailableTrue();
        }
        if (candidates.isEmpty()) return null;

        LocalDateTime now = LocalDateTime.now();

        return candidates.stream()
                .map(doc -> {
                    OperationalMetricsDto m = metricsService.getMetrics(doc.getId());
                    double score = m.getDoctorLoad() * 0.6 + Math.min(m.getQueueLength() / 10.0, 1.0) * 0.4;
                    List<TimeSlot> next = slotRepo.findAvailableAfter(doc.getId(), now, TimeSlot.SlotStatus.AVAILABLE, PageRequest.of(0, 1));
                    TimeSlot nextSlot = next.isEmpty() ? null : next.get(0);
                    return new Object[]{ doc, m, score, nextSlot };
                })
                .min(Comparator.comparingDouble(arr -> (double) arr[2]))
                .map(arr -> {
                    Doctor doc      = (Doctor) arr[0];
                    OperationalMetricsDto m = (OperationalMetricsDto) arr[1];
                    TimeSlot nextSlot = (TimeSlot) arr[3];
                    int waitMinutes = (m.getQueueLength() + m.getActiveConsultations())
                            * m.getAvgConsultationDuration();
                    return DoctorDto.RecommendationResponse.builder()
                            .doctorId(doc.getId())
                            .doctorName(doc.getUser().getFullName())
                            .specialty(doc.getSpecialty())
                            .doctorLoad(m.getDoctorLoad())
                            .queueLength(m.getQueueLength())
                            .estimatedWaitMinutes(waitMinutes)
                            .nextAvailableSlot(nextSlot != null ? nextSlot.getStartTime() : null)
                            .nextAvailableSlotId(nextSlot != null ? nextSlot.getId() : null)
                            .build();
                })
                .orElse(null);
    }

    private AppointmentDto.SlotResponse toSlotResponse(TimeSlot s, boolean resolveReservedTtl) {
        String effectiveStatus = s.getStatus().name();
        Long expiresAtMs = null;
        if (resolveReservedTtl && s.getStatus() == TimeSlot.SlotStatus.RESERVED) {
            try {
                Long ttl = redis.getExpire("slot-reservation:" + s.getId(), TimeUnit.MILLISECONDS);
                if (ttl != null && ttl > 0) {
                    expiresAtMs = Instant.now().plusMillis(ttl).toEpochMilli();
                } else {
                    effectiveStatus = "AVAILABLE";
                }
            } catch (Exception e) {
                log.debug("Could not fetch TTL for reserved slot {}: {}", s.getId(), e.getMessage());
            }
        }
        return AppointmentDto.SlotResponse.builder()
                .id(s.getId())
                .startTime(s.getStartTime())
                .endTime(s.getEndTime())
                .status(effectiveStatus)
                .expiresAtMs(expiresAtMs)
                .build();
    }
}
