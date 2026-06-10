package com.easydoc.service;

import org.springframework.stereotype.Service;

import java.util.UUID;

/**
 * Generates unique Jitsi Meet room links for video consultations.
 *
 * Rooms are based on random UUIDs so they are unguessable from the outside.
 * No Jitsi account, OAuth, or paid plan is required — meet.jit.si is free.
 * Room format: https://meet.jit.si/easydoc-<32-hex-chars>
 */
@Service
public class JitsiService {

    private static final String JITSI_BASE = "https://meet.jit.si/easydoc-";

    /** Returns a full meeting URL, e.g. https://meet.jit.si/easydoc-a1b2c3… */
    public String generateMeetingLink() {
        String roomId = UUID.randomUUID().toString().replace("-", "");
        return JITSI_BASE + roomId;
    }

    /**
     * Extracts the Jitsi room name from a stored meeting URL.
     * e.g. "https://meet.jit.si/easydoc-abc123" → "easydoc-abc123"
     */
    public String extractRoomName(String meetingLink) {
        if (meetingLink == null || !meetingLink.contains("/")) return null;
        return meetingLink.substring(meetingLink.lastIndexOf('/') + 1);
    }
}
