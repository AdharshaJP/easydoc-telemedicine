package com.easydoc.service;

import com.easydoc.config.RabbitMQConfig;
import com.easydoc.dto.AppointmentDto;
import com.easydoc.messaging.AppointmentEvent;
import com.easydoc.model.Appointment;
import com.easydoc.model.Doctor;
import com.easydoc.model.TimeSlot;
import com.easydoc.model.User;
import com.easydoc.repository.AppointmentRepository;
import com.easydoc.repository.DoctorRepository;
import com.easydoc.repository.TimeSlotRepository;
import com.easydoc.repository.UserRepository;
import io.micrometer.core.instrument.Counter;
import io.micrometer.core.instrument.MeterRegistry;
import jakarta.annotation.PostConstruct;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.persistence.PersistenceContext;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class AppointmentService {

    private final AppointmentRepository appointmentRepo;
    private final DoctorRepository doctorRepo;
    private final TimeSlotRepository slotRepo;
    private final UserRepository userRepo;
    private final StringRedisTemplate redis;
    private final RabbitTemplate rabbitTemplate;
    private final SimpMessagingTemplate ws;
    private final SlotReservationService reservationService;
    private final JitsiService jitsiService;
    private final MeterRegistry meterRegistry;

    @PersistenceContext
    private EntityManager entityManager;

    private Counter bookingSuccessCounter;
    private Counter bookingConflictCounter;
    private Counter emergencyCounter;

    @PostConstruct
    void initMetrics() {
        bookingSuccessCounter = Counter.builder("easydoc_booking_success_total")
                .description("Appointments successfully booked")
                .register(meterRegistry);
        bookingConflictCounter = Counter.builder("easydoc_booking_conflicts_total")
                .description("Double-booking attempts blocked by SELECT FOR UPDATE lock")
                .register(meterRegistry);
        emergencyCounter = Counter.builder("easydoc_emergency_bookings_total")
                .description("Emergency appointments created")
                .register(meterRegistry);
    }

    /**
     * Books an appointment.
     *
     * Two paths:
     *   RESERVED — patient previously called POST /api/slots/{id}/reserve.
     *              We verify ownership via the Redis key, consume it, then book.
     *   AVAILABLE — fallback path (direct API call without prior reservation).
     *              We acquire a short Redis lock for the duration of the transaction.
     */
    @Transactional
    public AppointmentDto.AppointmentResponse book(String patientEmail,
                                                    AppointmentDto.BookRequest req) {
        User patient = userRepo.findByEmail(patientEmail)
                .orElseThrow(() -> new IllegalArgumentException("Patient not found."));

        Doctor doctor = doctorRepo.findById(req.getDoctorId())
                .orElseThrow(() -> new IllegalArgumentException("Doctor not found."));

        TimeSlot slot = slotRepo.findById(req.getSlotId())
                .orElseThrow(() -> new IllegalArgumentException("Slot not found."));

        if (slot.getStatus() == TimeSlot.SlotStatus.RESERVED) {
            // Verify this patient owns the reservation and consume the key
            try {
                boolean owned = reservationService.verifyAndConsume(req.getSlotId(), patientEmail);
                if (!owned) {
                    throw new IllegalStateException("This slot is reserved by another patient.");
                }
            } catch (IllegalStateException e) {
                throw e;
            } catch (Exception e) {
                // Redis unavailable — log and proceed (best-effort)
                log.warn("Redis unavailable during reservation verify for slot {}: {}", req.getSlotId(), e.getMessage());
            }

        } else if (slot.getStatus() == TimeSlot.SlotStatus.AVAILABLE) {
            // refresh() forces a fresh DB read AND acquires a PESSIMISTIC_WRITE (SELECT FOR UPDATE)
            // lock in one step. This bypasses Hibernate's L1 cache, ensuring the post-lock
            // status check reflects the actual committed DB state — not a stale cached value.
            entityManager.refresh(slot, LockModeType.PESSIMISTIC_WRITE);
            if (slot.getStatus() != TimeSlot.SlotStatus.AVAILABLE) {
                bookingConflictCounter.increment();
                throw new IllegalStateException("Slot is no longer available.");
            }

        } else {
            bookingConflictCounter.increment();
            throw new IllegalStateException("Slot is not available for booking.");
        }

        slot.setStatus(TimeSlot.SlotStatus.BOOKED);
        slotRepo.save(slot);

        Appointment appt = Appointment.builder()
                .patient(patient)
                .doctor(doctor)
                .slot(slot)
                .urgency(req.getUrgency())
                .notes(req.getNotes())
                .status(Appointment.AppointmentStatus.CONFIRMED)
                .meetingLink(jitsiService.generateMeetingLink())
                .build();
        appointmentRepo.save(appt);

        // Publish to RabbitMQ — skipped gracefully if unavailable
        try {
            AppointmentEvent event = AppointmentEvent.of(appt);
            rabbitTemplate.convertAndSend(RabbitMQConfig.EXCHANGE, RabbitMQConfig.RK_BOOKED, event);
        } catch (Exception e) {
            log.warn("RabbitMQ unavailable, skipping event publish: {}", e.getMessage());
        }

        // Push real-time slot update via WebSocket
        try {
            ws.convertAndSend("/topic/slots/" + doctor.getId(), Map.of(
                "slotId", slot.getId(),
                "status", "BOOKED"
            ));
        } catch (Exception e) {
            log.warn("WebSocket send failed: {}", e.getMessage());
        }

        bookingSuccessCounter.increment();
        log.info("Appointment booked: patient={} doctor={} slot={}",
                patientEmail, doctor.getFullName(), slot.getId());

        return toResponse(appt);
    }

    public List<AppointmentDto.AppointmentResponse> getPatientAppointments(String email) {
        User patient = userRepo.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("Patient not found."));
        return appointmentRepo.findByPatientIdOrderByCreatedAtDesc(patient.getId())
                .stream().map(this::toResponse).collect(Collectors.toList());
    }

    public List<AppointmentDto.AppointmentResponse> getDoctorAppointments(String email) {
        User doctorUser = userRepo.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("User not found."));
        Doctor doctor = doctorRepo.findByUserId(doctorUser.getId())
                .orElseThrow(() -> new IllegalArgumentException("Doctor profile not found."));
        return appointmentRepo.findByDoctorIdOrderByCreatedAtDesc(doctor.getId())
                .stream().map(this::toResponse).collect(Collectors.toList());
    }

    @Transactional
    public AppointmentDto.AppointmentResponse cancel(Long appointmentId, String email) {
        Appointment appt = appointmentRepo.findById(appointmentId)
                .orElseThrow(() -> new IllegalArgumentException("Appointment not found."));
        if (!appt.getPatient().getEmail().equals(email)) {
            throw new SecurityException("Not your appointment.");
        }
        Long slotId = appt.getSlot().getId();
        appt.setStatus(Appointment.AppointmentStatus.CANCELLED);
        appointmentRepo.save(appt);
        slotRepo.markAvailable(slotId);

        try {
            AppointmentEvent event = AppointmentEvent.of(appt);
            rabbitTemplate.convertAndSend(RabbitMQConfig.EXCHANGE, RabbitMQConfig.RK_CANCELLED, event);
        } catch (Exception e) {
            log.warn("RabbitMQ unavailable, skipping cancel event: {}", e.getMessage());
        }

        try {
            ws.convertAndSend("/topic/slots/" + appt.getDoctor().getId(), Map.of(
                "slotId", slotId,
                "status", "AVAILABLE"
            ));
        } catch (Exception e) {
            log.warn("WebSocket send failed: {}", e.getMessage());
        }

        return toResponse(appt);
    }

    /**
     * Creates an emergency appointment (status=PENDING).
     * Auto-assigns the doctor's next available slot; broadcasts to doctor via WS.
     */
    @Transactional
    public AppointmentDto.AppointmentResponse bookEmergency(String patientEmail,
                                                             AppointmentDto.EmergencyBookRequest req) {
        User patient = userRepo.findByEmail(patientEmail)
                .orElseThrow(() -> new IllegalArgumentException("Patient not found."));
        Doctor doctor = doctorRepo.findById(req.getDoctorId())
                .orElseThrow(() -> new IllegalArgumentException("Doctor not found."));

        // Create a brand-new slot for emergency. Truncate to seconds then advance
        // until we find a startTime that doesn't already exist for this doctor —
        // avoids DataIntegrityViolationException from any unique(doctor_id, start_time) constraint.
        LocalDateTime slotTime = LocalDateTime.now().withNano(0);
        while (slotRepo.existsByDoctorIdAndStartTime(doctor.getId(), slotTime)) {
            slotTime = slotTime.plusSeconds(1);
        }
        TimeSlot slot = slotRepo.save(TimeSlot.builder()
                .doctor(doctor)
                .startTime(slotTime)
                .endTime(slotTime.plusMinutes(30))
                .status(TimeSlot.SlotStatus.BOOKED)
                .build());

        String notes = req.getSymptoms() != null ? req.getSymptoms() : "";
        if (req.getPriorityLevel() != null) notes = "[Priority: " + req.getPriorityLevel() + "] " + notes;

        Appointment appt = Appointment.builder()
                .patient(patient)
                .doctor(doctor)
                .slot(slot)
                .urgency(Appointment.UrgencyLevel.EMERGENCY)
                .notes(notes)
                .status(Appointment.AppointmentStatus.PENDING)
                .meetingLink(jitsiService.generateMeetingLink())
                .build();
        appointmentRepo.save(appt);

        // Notify doctor in real-time (include meeting link so doctor can join directly)
        try {
            ws.convertAndSend("/topic/emergency/" + doctor.getId(), Map.of(
                "appointmentId",  appt.getId(),
                "patientName",    patient.getFullName(),
                "symptoms",       req.getSymptoms() != null ? req.getSymptoms() : "",
                "urgencyScore",   req.getUrgencyScore() != null ? req.getUrgencyScore() : 5,
                "priorityLevel",  req.getPriorityLevel() != null ? req.getPriorityLevel() : "HIGH",
                "slotStart",      slot.getStartTime().toString(),
                "meetingLink",    appt.getMeetingLink()
            ));
        } catch (Exception e) {
            log.warn("WebSocket emergency send failed: {}", e.getMessage());
        }

        emergencyCounter.increment();
        log.info("Emergency appointment created: patient={} doctor={} appt={}",
                patientEmail, doctor.getFullName(), appt.getId());
        return toResponse(appt);
    }

    /**
     * Doctor accepts or declines an emergency appointment.
     * action must be "accept" or "decline".
     */
    @Transactional
    public AppointmentDto.AppointmentResponse respondToEmergency(Long appointmentId,
                                                                   String action,
                                                                   String doctorEmail) {
        Appointment appt = appointmentRepo.findById(appointmentId)
                .orElseThrow(() -> new IllegalArgumentException("Appointment not found."));

        if (!appt.getDoctor().getUser().getEmail().equals(doctorEmail)) {
            throw new SecurityException("Not your appointment.");
        }
        if (appt.getStatus() != Appointment.AppointmentStatus.PENDING) {
            throw new IllegalStateException("Appointment is no longer pending.");
        }

        TimeSlot slot = appt.getSlot();
        String wsStatus;
        if ("accept".equalsIgnoreCase(action)) {
            appt.setStatus(Appointment.AppointmentStatus.CONFIRMED);
            slot.setStatus(TimeSlot.SlotStatus.BOOKED);
            wsStatus = "BOOKED";
        } else if ("decline".equalsIgnoreCase(action)) {
            appt.setStatus(Appointment.AppointmentStatus.CANCELLED);
            slot.setStatus(TimeSlot.SlotStatus.AVAILABLE);
            wsStatus = "AVAILABLE";
        } else {
            throw new IllegalArgumentException("action must be 'accept' or 'decline'.");
        }

        slotRepo.save(slot);
        appointmentRepo.save(appt);

        // Notify patient via appointment-specific topic
        try {
            ws.convertAndSend("/topic/appointment/" + appointmentId, Map.of(
                "appointmentId", appt.getId(),
                "status",        appt.getStatus().name(),
                "action",        action.toLowerCase()
            ));
        } catch (Exception e) {
            log.warn("WebSocket appointment response send failed: {}", e.getMessage());
        }

        // Notify all patients subscribed to slot changes
        try {
            ws.convertAndSend("/topic/slots/" + appt.getDoctor().getId(), Map.of(
                "slotId", slot.getId(),
                "status", wsStatus
            ));
        } catch (Exception e) {
            log.warn("WebSocket slot update send failed: {}", e.getMessage());
        }

        return toResponse(appt);
    }

    /** Called by AI consumer to persist predicted scores. */
    @Transactional
    public void updateAiPredictions(Long appointmentId, int priorityScore, int waitMinutes) {
        appointmentRepo.findById(appointmentId).ifPresent(appt -> {
            appt.setAiPriorityScore(priorityScore);
            appt.setPredictedWaitMinutes(waitMinutes);
            appointmentRepo.save(appt);
        });
    }

    private AppointmentDto.AppointmentResponse toResponse(Appointment a) {
        return AppointmentDto.AppointmentResponse.builder()
                .id(a.getId())
                .doctorId(a.getDoctor().getId())
                .patientName(a.getPatient().getFullName())
                .doctorName(a.getDoctor().getFullName())
                .doctorSpecialty(a.getDoctor().getSpecialty())
                .slotStart(a.getSlot().getStartTime())
                .slotEnd(a.getSlot().getEndTime())
                .urgency(a.getUrgency())
                .status(a.getStatus())
                .predictedWaitMinutes(a.getPredictedWaitMinutes())
                .aiPriorityScore(a.getAiPriorityScore())
                .notes(a.getNotes())
                .meetingLink(a.getMeetingLink())
                .createdAt(a.getCreatedAt())
                .build();
    }

    public AppointmentDto.AppointmentResponse getById(Long appointmentId, String requesterEmail) {
        Appointment appt = appointmentRepo.findById(appointmentId)
                .orElseThrow(() -> new IllegalArgumentException("Appointment not found."));
        boolean isPatient = appt.getPatient().getEmail().equals(requesterEmail);
        boolean isDoctor  = appt.getDoctor().getUser().getEmail().equals(requesterEmail);
        if (!isPatient && !isDoctor) {
            throw new SecurityException("Access denied.");
        }
        return toResponse(appt);
    }
}
