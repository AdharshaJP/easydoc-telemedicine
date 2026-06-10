package com.easydoc.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import jakarta.persistence.*;
import lombok.*;

import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "doctors")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
@JsonIgnoreProperties({"hibernateLazyInitializer", "handler"})
public class Doctor {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Exclude passwordHash from all Doctor responses
    @OneToOne
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    @JsonIgnoreProperties({"passwordHash", "enabled", "createdAt"})
    private User user;

    @Column(nullable = false)
    private String specialty;

    @Column(nullable = false)
    private String licenseNumber;

    @Column(nullable = false)
    private boolean available = true;

    // Exclude slots from Doctor responses to break the circular reference
    @JsonIgnore
    @Builder.Default
    @OneToMany(mappedBy = "doctor", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<TimeSlot> slots = new ArrayList<>();

    public String getFullName() {
        return user != null ? user.getFullName() : "";
    }
}
