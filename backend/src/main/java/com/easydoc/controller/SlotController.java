package com.easydoc.controller;

import com.easydoc.dto.AppointmentDto;
import com.easydoc.service.DoctorService;
import com.easydoc.service.SlotReservationService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/slots")
@RequiredArgsConstructor
public class SlotController {

    private final SlotReservationService reservationService;
    private final DoctorService doctorService;

    /**
     * Reserves a slot for the authenticated patient.
     * If the patient already holds this slot, re-attaches and returns the remaining TTL.
     * If the patient holds a DIFFERENT slot, releases it first (one reservation per patient).
     */
    @PostMapping("/{slotId}/reserve")
    public ResponseEntity<Map<String, Object>> reserve(
            @PathVariable Long slotId,
            Authentication auth) {
        SlotReservationService.ReservationResult r =
                reservationService.reserve(slotId, auth.getName());
        return ResponseEntity.ok(Map.of(
            "slotId",     r.slotId(),
            "expiresAt",  r.expiresAt().toEpochMilli(),
            "ttlSeconds", r.ttlSeconds()
        ));
    }

    /**
     * Releases the patient's reservation early (navigating away, changing slot, etc.).
     */
    @DeleteMapping("/{slotId}/reserve")
    public ResponseEntity<Void> release(
            @PathVariable Long slotId,
            Authentication auth) {
        reservationService.release(slotId, auth.getName());
        return ResponseEntity.noContent().build();
    }

    /**
     * Returns the patient's currently active reservation (if any) so the frontend
     * can restore the countdown after a page refresh.
     */
    @GetMapping("/my-reservation")
    public ResponseEntity<Map<String, Object>> myReservation(Authentication auth) {
        SlotReservationService.ReservationResult r =
                reservationService.getActiveReservation(auth.getName());
        if (r == null) return ResponseEntity.ok(Map.of());
        return ResponseEntity.ok(Map.of(
            "slotId",     r.slotId(),
            "expiresAt",  r.expiresAt().toEpochMilli(),
            "ttlSeconds", r.ttlSeconds()
        ));
    }

    /**
     * Allows a doctor to update the status of one of their slots (AVAILABLE or BLOCKED).
     * Broadcasts the change via WebSocket so patient calendars update in real time.
     */
    @PatchMapping("/{slotId}/status")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<AppointmentDto.SlotResponse> updateStatus(
            @PathVariable Long slotId,
            @RequestBody Map<String, String> body,
            Authentication auth) {
        String newStatus = body.get("status");
        if (newStatus == null) throw new IllegalArgumentException("'status' field is required.");
        return ResponseEntity.ok(doctorService.updateSlotStatus(slotId, newStatus, auth.getName()));
    }
}
