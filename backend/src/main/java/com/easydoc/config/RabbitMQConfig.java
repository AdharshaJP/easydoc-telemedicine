package com.easydoc.config;

import org.springframework.amqp.core.*;
import org.springframework.amqp.rabbit.connection.ConnectionFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.amqp.support.converter.Jackson2JsonMessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RabbitMQConfig {

    public static final String EXCHANGE       = "easydoc.events";
    public static final String NOTIF_QUEUE    = "easydoc.notifications";
    public static final String ANALYTICS_QUEUE= "easydoc.analytics";
    public static final String AI_QUEUE       = "easydoc.ai";

    // Routing keys
    public static final String RK_BOOKED      = "appointment.booked";
    public static final String RK_CANCELLED   = "appointment.cancelled";
    public static final String RK_CONFIRMED   = "appointment.confirmed";

    @Bean
    public TopicExchange exchange() {
        return new TopicExchange(EXCHANGE);
    }

    @Bean public Queue notifQueue()     { return new Queue(NOTIF_QUEUE,     true); }
    @Bean public Queue analyticsQueue() { return new Queue(ANALYTICS_QUEUE, true); }
    @Bean public Queue aiQueue()        { return new Queue(AI_QUEUE,        true); }

    @Bean
    public Binding notifBinding(Queue notifQueue, TopicExchange exchange) {
        return BindingBuilder.bind(notifQueue).to(exchange).with("appointment.*");
    }

    @Bean
    public Binding analyticsBinding(Queue analyticsQueue, TopicExchange exchange) {
        return BindingBuilder.bind(analyticsQueue).to(exchange).with("appointment.*");
    }

    @Bean
    public Binding aiBinding(Queue aiQueue, TopicExchange exchange) {
        return BindingBuilder.bind(aiQueue).to(exchange).with("appointment.booked");
    }

    @Bean
    public Jackson2JsonMessageConverter messageConverter() {
        return new Jackson2JsonMessageConverter();
    }

    @Bean
    public RabbitTemplate rabbitTemplate(ConnectionFactory factory) {
        RabbitTemplate template = new RabbitTemplate(factory);
        template.setMessageConverter(messageConverter());
        return template;
    }
}
