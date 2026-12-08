package com.mentor.platform.realtime;

import java.util.List;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.context.annotation.Lazy;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.stereotype.Component;

import com.mentor.platform.auth.AuthUser;
import com.mentor.platform.auth.JwtService;
import com.mentor.platform.session.SessionService;

/**
 * Security for the WebSocket.
 *
 * Browsers can't add an "Authorization" header to a WebSocket handshake, so instead the
 * client sends the JWT inside the STOMP CONNECT frame. We check it here:
 *  - CONNECT:   token must be valid, otherwise the connection is refused
 *  - SUBSCRIBE: you can only listen to /topic/session/{id}/... if you are in that session
 */
@Component
public class StompAuthInterceptor implements ChannelInterceptor {

    private static final Pattern SESSION_TOPIC = Pattern.compile("^/topic/session/([0-9a-fA-F-]{36})/.+$");

    private final JwtService jwtService;
    private final SessionService sessionService;

    // @Lazy breaks a startup loop: SessionService needs the WebSocket config, which needs this class.
    public StompAuthInterceptor(JwtService jwtService, @Lazy SessionService sessionService) {
        this.jwtService = jwtService;
        this.sessionService = sessionService;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null || accessor.getCommand() == null) {
            return message;
        }

        if (accessor.getCommand() == StompCommand.CONNECT) {
            String header = accessor.getFirstNativeHeader("Authorization");
            if (header == null || !header.startsWith("Bearer ")) {
                throw new MessageDeliveryException("Missing token");
            }
            try {
                AuthUser user = jwtService.parseToken(header.substring(7));
                var authorities = List.of(new SimpleGrantedAuthority("ROLE_" + user.role().name()));
                // Remember the user for this connection. Controllers get it as a Principal.
                accessor.setUser(new UsernamePasswordAuthenticationToken(user, null, authorities));
            } catch (RuntimeException e) {
                throw new MessageDeliveryException("Invalid token");
            }
        }

        if (accessor.getCommand() == StompCommand.SUBSCRIBE) {
            AuthUser user = RealtimeUtils.authUser(accessor.getUser());
            String destination = String.valueOf(accessor.getDestination());
            if (destination.startsWith("/user/queue/")) {
                return message; // your own private error queue: always allowed
            }
            Matcher m = SESSION_TOPIC.matcher(destination);
            if (!m.matches() || !sessionService.isParticipant(UUID.fromString(m.group(1)), user.id())) {
                throw new MessageDeliveryException("Not allowed to subscribe to " + accessor.getDestination());
            }
        }
        return message;
    }
}
