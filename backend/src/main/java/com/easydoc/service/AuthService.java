package com.easydoc.service;

import com.easydoc.dto.AuthDto;
import com.easydoc.model.Doctor;
import com.easydoc.model.User;
import com.easydoc.repository.DoctorRepository;
import com.easydoc.repository.UserRepository;
import com.easydoc.security.JwtUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepo;
    private final DoctorRepository doctorRepo;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;

    @Transactional
    public AuthDto.AuthResponse register(AuthDto.RegisterRequest req) {
        if (userRepo.existsByEmail(req.getEmail())) {
            throw new IllegalArgumentException("Email already registered.");
        }
        User user = User.builder()
                .email(req.getEmail())
                .passwordHash(passwordEncoder.encode(req.getPassword()))
                .fullName(req.getFullName())
                .role(req.getRole() != null ? req.getRole() : User.Role.PATIENT)
                .build();
        userRepo.save(user);

        // Auto-create Doctor profile so /api/appointments/doctor works immediately
        if (user.getRole() == User.Role.DOCTOR) {
            String specialty = (req.getSpecialty() != null && !req.getSpecialty().isBlank())
                    ? req.getSpecialty() : "General Medicine";
            Doctor doctor = Doctor.builder()
                    .user(user)
                    .specialty(specialty)
                    .licenseNumber("LIC-" + user.getId())
                    .available(true)
                    .build();
            doctorRepo.save(doctor);
        }

        return buildResponse(user);
    }

    public AuthDto.AuthResponse login(AuthDto.LoginRequest req) {
        User user = userRepo.findByEmail(req.getEmail())
                .orElseThrow(() -> new IllegalArgumentException("Invalid credentials."));
        if (!passwordEncoder.matches(req.getPassword(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Invalid credentials.");
        }
        if (!user.isEnabled()) {
            throw new IllegalStateException("Account disabled.");
        }
        return buildResponse(user);
    }

    private AuthDto.AuthResponse buildResponse(User user) {
        String token = jwtUtil.generateToken(user.getEmail(), user.getRole().name());
        AuthDto.AuthResponse res = new AuthDto.AuthResponse();
        res.setToken(token);
        res.setEmail(user.getEmail());
        res.setFullName(user.getFullName());
        res.setRole(user.getRole().name());
        return res;
    }
}
