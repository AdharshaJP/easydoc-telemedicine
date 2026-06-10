package com.easydoc.controller;

import com.easydoc.dto.OperationalMetricsDto;
import com.easydoc.service.OperationalMetricsService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Exposes live scheduling metrics for a doctor.
 * The AI Assistant frontend fetches these before calling the AI microservice
 * so that wait-time and congestion predictions use real operational data
 * instead of placeholder values.
 *
 * GET /api/doctors/{doctorId}/metrics
 */
@RestController
@RequestMapping("/api/doctors")
@RequiredArgsConstructor
public class OperationalMetricsController {

    private final OperationalMetricsService metricsService;

    @GetMapping("/{doctorId}/metrics")
    public ResponseEntity<OperationalMetricsDto> getMetrics(@PathVariable Long doctorId) {
        return ResponseEntity.ok(metricsService.getMetrics(doctorId));
    }
}
