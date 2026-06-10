package com.easydoc.controller;

import com.easydoc.model.Appointment;
import com.easydoc.repository.AppointmentRepository;
import com.easydoc.repository.DoctorRepository;
import com.easydoc.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private final UserRepository userRepo;
    private final DoctorRepository doctorRepo;
    private final AppointmentRepository appointmentRepo;

    @GetMapping("/stats")
    public ResponseEntity<Map<String, Object>> stats() {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("totalUsers",           userRepo.count());
        map.put("totalDoctors",         doctorRepo.count());
        map.put("confirmedAppointments",appointmentRepo.countByStatus(Appointment.AppointmentStatus.CONFIRMED));
        map.put("completedAppointments",appointmentRepo.countByStatus(Appointment.AppointmentStatus.COMPLETED));
        map.put("cancelledAppointments",appointmentRepo.countByStatus(Appointment.AppointmentStatus.CANCELLED));
        map.put("pendingAppointments",  appointmentRepo.countByStatus(Appointment.AppointmentStatus.PENDING));
        return ResponseEntity.ok(map);
    }
}
