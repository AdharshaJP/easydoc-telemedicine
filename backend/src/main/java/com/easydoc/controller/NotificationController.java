package com.easydoc.controller;

import com.easydoc.model.Notification;
import com.easydoc.model.User;
import com.easydoc.repository.NotificationRepository;
import com.easydoc.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationRepository notifRepo;
    private final UserRepository userRepo;

    @GetMapping
    public ResponseEntity<List<Notification>> getAll(Authentication auth) {
        User user = userRepo.findByEmail(auth.getName()).orElseThrow();
        return ResponseEntity.ok(notifRepo.findByUserIdOrderByCreatedAtDesc(user.getId()));
    }

    @GetMapping("/unread")
    public ResponseEntity<List<Notification>> getUnread(Authentication auth) {
        User user = userRepo.findByEmail(auth.getName()).orElseThrow();
        return ResponseEntity.ok(
            notifRepo.findByUserIdAndReadFalseOrderByCreatedAtDesc(user.getId()));
    }

    @GetMapping("/count")
    public ResponseEntity<Map<String, Long>> unreadCount(Authentication auth) {
        User user = userRepo.findByEmail(auth.getName()).orElseThrow();
        long count = notifRepo.countByUserIdAndReadFalse(user.getId());
        return ResponseEntity.ok(Map.of("count", count));
    }

    @PostMapping("/{id}/read")
    public ResponseEntity<Void> markRead(@PathVariable Long id, Authentication auth) {
        notifRepo.findById(id).ifPresent(n -> {
            n.setRead(true);
            notifRepo.save(n);
        });
        return ResponseEntity.ok().build();
    }

    @PostMapping("/read-all")
    public ResponseEntity<Void> markAllRead(Authentication auth) {
        User user = userRepo.findByEmail(auth.getName()).orElseThrow();
        List<Notification> unread =
            notifRepo.findByUserIdAndReadFalseOrderByCreatedAtDesc(user.getId());
        unread.forEach(n -> n.setRead(true));
        notifRepo.saveAll(unread);
        return ResponseEntity.ok().build();
    }
}
