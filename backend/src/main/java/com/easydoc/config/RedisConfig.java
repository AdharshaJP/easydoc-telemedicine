package com.easydoc.config;

import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;

@Configuration
@Slf4j
public class RedisConfig {

    @Bean
    public StringRedisTemplate stringRedisTemplate(RedisConnectionFactory factory) {
        return new StringRedisTemplate(factory);
    }

    /**
     * Required by RedisKeyExpirationListener (extends KeyExpirationEventMessageListener).
     * Also enables Redis keyspace notifications for expired-key events (notify-keyspace-events Ex),
     * which is what fires the TTL callback when a slot reservation expires.
     */
    @Bean
    public RedisMessageListenerContainer redisMessageListenerContainer(RedisConnectionFactory factory) {
        // Enable keyspace notifications: E = keyevent events, x = expired events
        try {
            factory.getConnection().serverCommands().setConfig("notify-keyspace-events", "Ex");
            log.info("Redis keyspace notifications enabled (Ex)");
        } catch (Exception e) {
            log.warn("Could not enable Redis keyspace notifications (slot expiry will not auto-release): {}", e.getMessage());
        }

        RedisMessageListenerContainer container = new RedisMessageListenerContainer();
        container.setConnectionFactory(factory);
        return container;
    }
}
