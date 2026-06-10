package com.easydoc.service;

import com.easydoc.model.TimeSlot;
import com.easydoc.repository.TimeSlotRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;

@Service
@RequiredArgsConstructor
@Slf4j
public class SlotReservationService {

    public static final Duration RESERVATION_TTL = Duration.ofSeconds(90);
    public static final String KEY_PREFIX = "slot-reservation:";
    private static final String PATIENT_KEY = "patient-res:";

    private final StringRedisTemplate redis;
    private final TimeSlotRepository slotRepo;
    private final SimpMessagingTemplate ws;

    // ── Startup: clear any stale RESERVED rows left from previous runs ─────────

    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void cleanupStaleReservations() {
        try {
            List<TimeSlot> reserved = slotRepo.findByStatus(TimeSlot.SlotStatus.RESERVED);
            if (reserved.isEmpty()) return;
            log.info("Startup: checking {} RESERVED slot(s) for stale Redis keys", reserved.size());
            for (TimeSlot slot : reserved) {
                try {
                    String owner = redis.opsForValue().get(KEY_PREFIX + slot.getId());
                    if (owner == null) {
                        slot.setStatus(TimeSlot.SlotStatus.AVAILABLE);
                        slotRepo.save(slot);
                        log.info("Reset stale RESERVED slot {} → AVAILABLE (Redis key absent)", slot.getId());
                    }
                } catch (Exception e) {
                    log.warn("Could not check Redis for slot {}: {}", slot.getId(), e.getMessage());
                }
            }
        } catch (Exception e) {
            log.warn("Startup cleanup failed: {}", e.getMessage());
        }
    }

    // ── Reserve ────────────────────────────────────────────────────────────────

    /**
     * Rules enforced here:
     *   1. One reservation per patient — if the patient holds a different slot, release it first.
     *   2. Re-attach  — if the patient already holds THIS slot, return the remaining TTL instead
     *      of throwing (handles page-refresh / re-click).
     *   3. Stale heal — if DB says RESERVED but Redis key is gone (listener missed the expiry),
     *      treat the slot as AVAILABLE and re-claim it.
     */
    @Transactional
    public ReservationResult reserve(Long slotId, String patientEmail) {
        String slotKey    = KEY_PREFIX + slotId;
        String patientKey = PATIENT_KEY + patientEmail;

        // ── Re-attach check: if the patient already holds THIS slot, return remaining TTL ──
        try {
            String currentSlot = redis.opsForValue().get(patientKey);
            if (currentSlot != null && Long.parseLong(currentSlot) == slotId) {
                Long ttlMs = redis.getExpire(slotKey, TimeUnit.MILLISECONDS);
                Instant expiresAt = (ttlMs != null && ttlMs > 0)
                        ? Instant.now().plusMillis(ttlMs)
                        : Instant.now().plus(RESERVATION_TTL);
                long ttlSec = (ttlMs != null && ttlMs > 0) ? ttlMs / 1000 : RESERVATION_TTL.getSeconds();
                log.info("Patient {} re-attached to reservation for slot {} ({}s left)", patientEmail, slotId, ttlSec);
                return new ReservationResult(slotId, expiresAt, ttlSec);
            }
        } catch (Exception e) {
            log.warn("Redis patient-key re-attach check failed (continuing): {}", e.getMessage());
        }

        // ── Slot status check ─────────────────────────────────────────────────
        TimeSlot slot = slotRepo.findById(slotId)
                .orElseThrow(() -> new IllegalArgumentException("Slot not found."));

        if (slot.getStatus() == TimeSlot.SlotStatus.RESERVED) {
            String currentOwner = null;
            try {
                currentOwner = redis.opsForValue().get(slotKey);
            } catch (Exception e) {
                log.warn("Redis key check failed for slot {}: {}", slotId, e.getMessage());
            }

            if (currentOwner != null) {
                if (currentOwner.equals(patientEmail)) {
                    // Same patient — DB and Redis agree; re-attach
                    Long ttlMs = redis.getExpire(slotKey, TimeUnit.MILLISECONDS);
                    Instant expiresAt = (ttlMs != null && ttlMs > 0)
                            ? Instant.now().plusMillis(ttlMs)
                            : Instant.now().plus(RESERVATION_TTL);
                    return new ReservationResult(slotId, expiresAt,
                            ttlMs != null ? ttlMs / 1000 : RESERVATION_TTL.getSeconds());
                }
                throw new IllegalStateException(
                        "This slot is held by another patient. Please choose a different time.");
            }

            // Stale DB state — Redis key is gone. Fall through to re-claim.
            log.info("Slot {} has stale RESERVED state (Redis key absent) — auto-healing", slotId);

        } else if (slot.getStatus() != TimeSlot.SlotStatus.AVAILABLE) {
            throw new IllegalStateException("Slot is not available for reservation.");
        }

        // ── Atomic Redis claim for new slot FIRST ────────────────────────────
        // We claim the new slot before releasing the old one so the patient never
        // loses their existing reservation if the new slot is already taken.
        Boolean set = redis.opsForValue().setIfAbsent(slotKey, patientEmail, RESERVATION_TTL);
        if (!Boolean.TRUE.equals(set)) {
            throw new IllegalStateException(
                    "Slot was just reserved by someone else. Please choose a different time.");
        }

        // ── New slot claimed — NOW release old reservation if patient had one ─
        try {
            String currentSlot = redis.opsForValue().get(patientKey);
            if (currentSlot != null) {
                long heldSlotId = Long.parseLong(currentSlot);
                if (heldSlotId != slotId) {
                    log.info("Patient {} releasing old slot {} after claiming slot {}", patientEmail, heldSlotId, slotId);
                    redis.delete(KEY_PREFIX + heldSlotId);
                    resetSlotToAvailable(heldSlotId);
                }
            }
        } catch (Exception e) {
            log.warn("Redis patient-key old-slot release failed (continuing): {}", e.getMessage());
        }

        try {
            slot.setStatus(TimeSlot.SlotStatus.RESERVED);
            slotRepo.save(slot);
            redis.opsForValue().set(patientKey, String.valueOf(slotId), RESERVATION_TTL);
        } catch (Exception e) {
            try { redis.delete(slotKey); } catch (Exception ignored) {}
            throw e;
        }

        Instant expiresAt = Instant.now().plus(RESERVATION_TTL);
        broadcastSlotUpdate(slot.getDoctor().getId(), slotId, "RESERVED", expiresAt.toEpochMilli());

        log.info("Slot {} reserved by {} until {}", slotId, patientEmail, expiresAt);
        return new ReservationResult(slotId, expiresAt, RESERVATION_TTL.getSeconds());
    }

    // ── Release (patient-initiated) ────────────────────────────────────────────

    @Transactional
    public void release(Long slotId, String patientEmail) {
        String slotKey    = KEY_PREFIX + slotId;
        String patientKey = PATIENT_KEY + patientEmail;

        try {
            String owner = redis.opsForValue().get(slotKey);
            if (owner != null && !owner.equals(patientEmail)) {
                throw new SecurityException("Cannot release a reservation you do not own.");
            }
            redis.delete(slotKey);
            // Only clear patient key if it still points to this slot
            String current = redis.opsForValue().get(patientKey);
            if (String.valueOf(slotId).equals(current)) {
                redis.delete(patientKey);
            }
        } catch (SecurityException e) {
            throw e;
        } catch (Exception e) {
            log.warn("Redis unavailable during release of slot {}: {}", slotId, e.getMessage());
        }

        resetSlotToAvailable(slotId);
        log.info("Slot {} released by {}", slotId, patientEmail);
    }

    // ── Query: patient's active reservation ────────────────────────────────────

    public ReservationResult getActiveReservation(String patientEmail) {
        try {
            String currentSlot = redis.opsForValue().get(PATIENT_KEY + patientEmail);
            if (currentSlot == null) return null;

            Long slotId = Long.parseLong(currentSlot);
            Long ttlMs  = redis.getExpire(KEY_PREFIX + slotId, TimeUnit.MILLISECONDS);
            if (ttlMs == null || ttlMs <= 0) return null;

            return new ReservationResult(slotId, Instant.now().plusMillis(ttlMs), ttlMs / 1000);
        } catch (Exception e) {
            log.warn("Could not retrieve active reservation for {}: {}", patientEmail, e.getMessage());
            return null;
        }
    }

    // ── Verify + consume on booking ────────────────────────────────────────────

    /**
     * Called by AppointmentService.book(). Verifies ownership and deletes both
     * the slot key and the patient key. Returns false only when a DIFFERENT patient
     * actively holds the slot.
     */
    public boolean verifyAndConsume(Long slotId, String patientEmail) {
        String slotKey    = KEY_PREFIX + slotId;
        String patientKey = PATIENT_KEY + patientEmail;
        try {
            String owner = redis.opsForValue().get(slotKey);
            if (owner != null && !owner.equals(patientEmail)) {
                return false;
            }
            redis.delete(slotKey);
            String current = redis.opsForValue().get(patientKey);
            if (String.valueOf(slotId).equals(current)) {
                redis.delete(patientKey);
            }
        } catch (Exception e) {
            log.warn("Redis unavailable during verifyAndConsume for slot {}: {}", slotId, e.getMessage());
        }
        return true;
    }

    // ── Redis keyspace expiry callback ─────────────────────────────────────────

    @Transactional
    public void onReservationExpired(Long slotId) {
        log.info("Reservation TTL expired for slot {} — releasing to AVAILABLE", slotId);
        resetSlotToAvailable(slotId);
        // patient-res:{email} key expires on its own (same TTL)
    }

    // ── Helpers ────────────────────────────────────────────────────────────────

    private void resetSlotToAvailable(Long slotId) {
        slotRepo.findById(slotId).ifPresent(slot -> {
            // Never touch booked or blocked slots
            if (slot.getStatus() == TimeSlot.SlotStatus.BOOKED
             || slot.getStatus() == TimeSlot.SlotStatus.BLOCKED) return;
            Long doctorId = slot.getDoctor().getId();
            if (slot.getStatus() == TimeSlot.SlotStatus.RESERVED) {
                slot.setStatus(TimeSlot.SlotStatus.AVAILABLE);
                slotRepo.save(slot);
                log.info("Slot {} → AVAILABLE", slotId);
            }
            // Always broadcast regardless of prior DB state so every connected
            // client clears the "Held" badge immediately.
            broadcastSlotUpdate(doctorId, slotId, "AVAILABLE", null);
        });
    }

    private void broadcastSlotUpdate(Long doctorId, Long slotId, String status, Long expiresAtMs) {
        try {
            Map<String, Object> payload = new HashMap<>();
            payload.put("slotId", slotId);
            payload.put("status", status);
            if (expiresAtMs != null) payload.put("expiresAt", expiresAtMs);
            ws.convertAndSend("/topic/slots/" + doctorId, payload);
        } catch (Exception e) {
            log.warn("WebSocket broadcast failed for slot {}: {}", slotId, e.getMessage());
        }
    }

    public record ReservationResult(Long slotId, Instant expiresAt, long ttlSeconds) {}
}
