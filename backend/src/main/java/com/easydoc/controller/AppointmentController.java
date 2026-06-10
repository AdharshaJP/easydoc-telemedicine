package com.easydoc.controller;

import com.easydoc.dto.AppointmentDto;
import com.easydoc.service.AppointmentService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/appointments")
@RequiredArgsConstructor
public class AppointmentController {

    private final AppointmentService appointmentService;

    @PostMapping
    public ResponseEntity<AppointmentDto.AppointmentResponse> book(
            Authentication auth,
            @Valid @RequestBody AppointmentDto.BookRequest req) {
        return ResponseEntity.ok(appointmentService.book(auth.getName(), req));
    }

    @GetMapping("/my")
    public ResponseEntity<List<AppointmentDto.AppointmentResponse>> myAppointments(
            Authentication auth) {
        return ResponseEntity.ok(appointmentService.getPatientAppointments(auth.getName()));
    }

    @GetMapping("/doctor")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<List<AppointmentDto.AppointmentResponse>> doctorAppointments(
            Authentication auth) {
        return ResponseEntity.ok(appointmentService.getDoctorAppointments(auth.getName()));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<AppointmentDto.AppointmentResponse> cancel(
            @PathVariable Long id,
            Authentication auth) {
        return ResponseEntity.ok(appointmentService.cancel(id, auth.getName()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<AppointmentDto.AppointmentResponse> getById(
            @PathVariable Long id,
            Authentication auth) {
        return ResponseEntity.ok(appointmentService.getById(id, auth.getName()));
    }

    /**
     * Patient books an emergency appointment. Doctor is notified via WebSocket.
     * Returns the created appointment (status=PENDING) including the appointmentId
     * the patient should subscribe to on /topic/appointment/{id}.
     */
    @PostMapping("/emergency")
    public ResponseEntity<AppointmentDto.AppointmentResponse> bookEmergency(
            Authentication auth,
            @RequestBody AppointmentDto.EmergencyBookRequest req) {
        return ResponseEntity.ok(appointmentService.bookEmergency(auth.getName(), req));
    }

    /**
     * Doctor accepts or declines a pending emergency appointment.
     * Body: {"action": "accept"} or {"action": "decline"}
     */
    @PatchMapping("/{id}/respond")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<AppointmentDto.AppointmentResponse> respondToEmergency(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            Authentication auth) {
        String action = body.get("action");
        if (action == null) throw new IllegalArgumentException("'action' field is required.");
        return ResponseEntity.ok(appointmentService.respondToEmergency(id, action, auth.getName()));
    }
}
