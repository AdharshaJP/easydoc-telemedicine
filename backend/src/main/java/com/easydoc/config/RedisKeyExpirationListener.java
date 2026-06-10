package com.easydoc.config;

import com.easydoc.service.SlotReservationService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.connection.Message;
import org.springframework.data.redis.listener.KeyExpirationEventMessageListener;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;
import org.springframework.stereotype.Component;

/**
 * Listens for Redis keyspace expiry events on the pattern "slot-reservation:{slotId}".
 * When a reservation TTL fires, resets the slot back to AVAILABLE and broadcasts
 * the change via WebSocket so all connected clients update immediately.
 *
 * Requires notify-keyspace-events to include 'E' (keyevent) and 'x' (expired).
 * This is configured in RedisConfig.
 */
@Component
@Slf4j
public class RedisKeyExpirationListener extends KeyExpirationEventMessageListener {

    private static final String KEY_PREFIX = SlotReservationService.KEY_PREFIX;
    private final SlotReservationService reservationService;

    public RedisKeyExpirationListener(RedisMessageListenerContainer container,
                                       SlotReservationService reservationService) {
        super(container);
        this.reservationService = reservationService;
    }

    /** Silently skips registration if Redis is unavailable at startup. */
    @Override
    public void afterPropertiesSet() {
        try {
            super.afterPropertiesSet();
            log.info("Redis key-expiry listener registered (slot TTLs will auto-release)");
        } catch (Exception e) {
            log.warn("Redis unavailable — key-expiry listener not registered. " +
                     "Slot TTLs will rely on frontend-side release only: {}", e.getMessage());
        }
    }

    @Override
    public void onMessage(Message message, byte[] pattern) {
        String expiredKey = message.toString();
        if (!expiredKey.startsWith(KEY_PREFIX)) return;

        try {
            Long slotId = Long.parseLong(expiredKey.substring(KEY_PREFIX.length()));
            reservationService.onReservationExpired(slotId);
        } catch (NumberFormatException e) {
            log.warn("Unexpected key format in expiry event: {}", expiredKey);
        } catch (Exception e) {
            log.error("Error handling reservation expiry for key {}: {}", expiredKey, e.getMessage(), e);
        }
    }
}
