package com.easydoc.controller;

import com.easydoc.dto.AppointmentDto;
import com.easydoc.dto.DoctorDto;
import com.easydoc.model.Doctor;
import com.easydoc.service.DoctorService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/doctors")
@RequiredArgsConstructor
public class DoctorController {

    private final DoctorService doctorService;

    @GetMapping
    public ResponseEntity<List<Doctor>> listAvailable() {
        return ResponseEntity.ok(doctorService.getAvailableDoctors());
    }

    @GetMapping("/specialty/{specialty}")
    public ResponseEntity<List<Doctor>> bySpecialty(@PathVariable String specialty) {
        return ResponseEntity.ok(doctorService.getDoctorsBySpecialty(specialty));
    }

    /**
     * Returns doctors who are available AND not currently in a booked appointment.
     * Optional ?specialty= filter; falls back to all available if specialty returns nothing.
     */
    @GetMapping("/available-now")
    public ResponseEntity<List<Doctor>> availableNow(
            @RequestParam(required = false) String specialty) {
        return ResponseEntity.ok(specialty != null && !specialty.isBlank()
                ? doctorService.getAvailableDoctorsBySpecialtyNow(specialty)
                : doctorService.getAvailableDoctorsNow());
    }

    @GetMapping("/{doctorId}/slots")
    public ResponseEntity<List<AppointmentDto.SlotResponse>> slots(
            @PathVariable Long doctorId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return ResponseEntity.ok(doctorService.getAvailableSlots(doctorId, date));
    }

    @PostMapping("/{doctorId}/slots/generate")
    public ResponseEntity<Map<String, String>> generateSlots(
            @PathVariable Long doctorId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        doctorService.generateDailySlots(doctorId, date);
        return ResponseEntity.ok(Map.of("message", "Slots generated for " + date));
    }

    /** Returns the authenticated doctor's profile (specialty, licenseNumber, etc.). */
    @GetMapping("/me")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<Doctor> myProfile(Authentication auth) {
        return ResponseEntity.ok(doctorService.getMyProfile(auth.getName()));
    }

    /** Returns all slots for the doctor's week (7 days starting from ?date=). */
    @GetMapping("/me/slots/week")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<List<AppointmentDto.SlotResponse>> myWeekSlots(
            Authentication auth,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        return ResponseEntity.ok(doctorService.getSlotsForWeek(auth.getName(), date));
    }

    /** Updates the doctor's specialty (and future profile fields). */
    @PatchMapping("/me/profile")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<Doctor> updateProfile(
            Authentication auth,
            @RequestBody Map<String, String> body) {
        String specialty = body.get("specialty");
        if (specialty == null || specialty.isBlank())
            throw new IllegalArgumentException("'specialty' field is required.");
        return ResponseEntity.ok(doctorService.updateDoctorProfile(auth.getName(), specialty));
    }

    /** Toggles the doctor's overall availability (pause/resume accepting bookings). */
    @PatchMapping("/me/availability")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<Doctor> updateAvailability(
            Authentication auth,
            @RequestBody Map<String, Boolean> body) {
        Boolean available = body.get("available");
        if (available == null) throw new IllegalArgumentException("'available' field is required.");
        return ResponseEntity.ok(doctorService.updateAvailability(auth.getName(), available));
    }

    /** Returns the best-fit doctor for the given specialty based on load and queue length. */
    @GetMapping("/recommend")
    public ResponseEntity<DoctorDto.RecommendationResponse> recommend(
            @RequestParam(required = false) String specialty) {
        DoctorDto.RecommendationResponse rec = doctorService.recommendDoctor(specialty);
        if (rec == null) return ResponseEntity.noContent().build();
        return ResponseEntity.ok(rec);
    }
}
