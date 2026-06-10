package com.easydoc.controller;

import com.easydoc.model.User;
import com.easydoc.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserRepository userRepo;

    @GetMapping("/me")
    public ResponseEntity<Map<String, Object>> getProfile(Authentication auth) {
        User user = userRepo.findByEmail(auth.getName())
                .orElseThrow(() -> new IllegalArgumentException("User not found."));
        return ResponseEntity.ok(Map.of(
            "id",       user.getId(),
            "email",    user.getEmail(),
            "fullName", user.getFullName(),
            "role",     user.getRole().name(),
            "location", user.getLocation() != null ? user.getLocation() : ""
        ));
    }

    @PatchMapping("/me/location")
    public ResponseEntity<Map<String, String>> updateLocation(
            @RequestBody Map<String, String> body,
            Authentication auth) {
        String location = body.get("location");
        if (location == null) throw new IllegalArgumentException("'location' field is required.");
        User user = userRepo.findByEmail(auth.getName())
                .orElseThrow(() -> new IllegalArgumentException("User not found."));
        user.setLocation(location.trim());
        userRepo.save(user);
        return ResponseEntity.ok(Map.of("location", user.getLocation()));
    }
}
