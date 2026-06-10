package com.easydoc.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;

@Entity
@Table(name = "appointments")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Appointment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "patient_id", nullable = false)
    private User patient;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "doctor_id", nullable = false)
    private Doctor doctor;

    @ManyToOne
    @JoinColumn(name = "slot_id", nullable = false)
    private TimeSlot slot;

    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    private UrgencyLevel urgency;

    @Builder.Default
    @Column(nullable = false)
    @Enumerated(EnumType.STRING)
    private AppointmentStatus status = AppointmentStatus.PENDING;

    private String notes;

    /** AI-predicted wait time in minutes */
    private Integer predictedWaitMinutes;

    /** AI-predicted priority score (0–100) */
    private Integer aiPriorityScore;

    /** Unique Jitsi Meet URL for this consultation, e.g. https://meet.jit.si/easydoc-<uuid> */
    @Column(length = 512)
    private String meetingLink;

    @CreationTimestamp
    private Instant createdAt;

    public enum AppointmentStatus {
        PENDING, CONFIRMED, COMPLETED, CANCELLED
    }

    public enum UrgencyLevel {
        EMERGENCY, NORMAL, ROUTINE
    }
}
