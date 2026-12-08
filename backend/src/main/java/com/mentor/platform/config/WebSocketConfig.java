package com.mentor.platform.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

import com.mentor.platform.realtime.StompAuthInterceptor;

/**
 * Real-time setup using STOMP over WebSocket.
 *
 * Think of it like a tiny chat server with "rooms" (topics):
 *  - Browser connects once to  /ws
 *  - Browser SENDS to          /app/session/{id}/code     -> handled by a @MessageMapping method
 *  - Server BROADCASTS to      /topic/session/{id}/code   -> everyone subscribed gets it
 */
@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    @Value("${app.frontend-url}")
    private String frontendUrl;

    private final StompAuthInterceptor stompAuthInterceptor;

    public WebSocketConfig(StompAuthInterceptor stompAuthInterceptor) {
        this.stompAuthInterceptor = stompAuthInterceptor;
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws")
                .setAllowedOriginPatterns(frontendUrl)
                // SockJS = fallback for networks that block WebSockets (uses HTTP tricks instead).
                .withSockJS();
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.enableSimpleBroker("/topic", "/queue"); // in-memory broker: /topic = rooms, /queue = private
        registry.setApplicationDestinationPrefixes("/app"); // messages for our controllers
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        // Every incoming STOMP frame passes through our auth check first.
        registration.interceptors(stompAuthInterceptor);
    }
}
