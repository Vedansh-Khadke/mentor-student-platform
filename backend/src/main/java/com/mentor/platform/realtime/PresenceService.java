package com.mentor.platform.realtime;

import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.stereotype.Service;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;
import org.springframework.web.socket.messaging.SessionSubscribeEvent;

/**
 * Who is online in each session room?
 *
 * Every browser tab has its own WebSocket connection (with a "connection id").
 * - When a tab subscribes to /topic/session/{id}/status, we mark that user online.
 * - When the connection closes (tab closed, Wi-Fi lost, heartbeat missed), Spring fires
 *   SessionDisconnectEvent and we mark them offline.
 * After each change we broadcast {"online": [userIds]} on /topic/session/{id}/presence.
 */
@Service
public class PresenceService {

    private record Connection(UUID sessionId, UUID userId) {
    }

    private static final String STATUS_SUFFIX = "/status";
    private static final String PREFIX = "/topic/session/";

    // connection id -> which session/user it belongs to
    private final Map<String, Connection> connections = new ConcurrentHashMap<>();
    private final SimpMessagingTemplate messaging;

    public PresenceService(SimpMessagingTemplate messaging) {
        this.messaging = messaging;
    }

    @EventListener
    public void onSubscribe(SessionSubscribeEvent event) {
        StompHeaderAccessor accessor = StompHeaderAccessor.wrap(event.getMessage());
        String destination = accessor.getDestination();
        if (destination == null || !destination.startsWith(PREFIX) || !destination.endsWith(STATUS_SUFFIX)) {
            return;
        }
        UUID sessionId = UUID.fromString(destination.substring(PREFIX.length(), destination.length() - STATUS_SUFFIX.length()));
        UUID userId = RealtimeUtils.authUser(accessor.getUser()).id();
        connections.put(accessor.getSessionId(), new Connection(sessionId, userId));
        broadcast(sessionId);
    }

    @EventListener
    public void onDisconnect(SessionDisconnectEvent event) {
        Connection c = connections.remove(event.getSessionId());
        if (c != null) {
            broadcast(c.sessionId());
        }
    }

    public Set<UUID> online(UUID sessionId) {
        return connections.values().stream()
                .filter(c -> c.sessionId().equals(sessionId))
                .map(Connection::userId)
                .collect(Collectors.toSet());
    }

    private void broadcast(UUID sessionId) {
        Object payload = Map.of("online", online(sessionId)); // typed as Object so Java picks the right method
        messaging.convertAndSend(PREFIX + sessionId + "/presence", payload);
    }
}
