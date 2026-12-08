package com.mentor.platform.realtime;

import java.security.Principal;
import java.util.Set;
import java.util.UUID;

import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.stereotype.Controller;

import com.mentor.platform.auth.AuthUser;
import com.mentor.platform.realtime.dto.SignalMessage;
import com.mentor.platform.session.SessionService;

/**
 * WebRTC signaling.
 *
 * Video and audio do NOT go through our server: they flow directly between the two
 * browsers. But before that, the browsers must exchange "how to reach me" notes
 * (SDP offer/answer + ICE candidates). This controller relays those notes:
 *   /app/session/{id}/signal  ->  /topic/session/{id}/signal
 */
@Controller
public class SignalingController {

    private static final Set<String> TYPES = Set.of("ready", "offer", "answer", "ice", "leave");
    private static final int MAX_SIZE = 20_000; // SDP is a few KB; reject anything huge

    private final SessionService sessionService;

    public SignalingController(SessionService sessionService) {
        this.sessionService = sessionService;
    }

    @MessageMapping("/session/{sessionId}/signal")
    @SendTo("/topic/session/{sessionId}/signal")
    public SignalMessage relay(@DestinationVariable UUID sessionId, @Payload SignalMessage msg, Principal principal) {
        AuthUser user = RealtimeUtils.authUser(principal);
        if (!sessionService.isOpenForParticipant(sessionId, user.id())) {
            throw new IllegalStateException("Not allowed to signal in this session");
        }
        if (msg.type() == null || !TYPES.contains(msg.type())) {
            throw new IllegalArgumentException("Unknown signal type");
        }
        if (msg.data() != null && msg.data().toString().length() > MAX_SIZE) {
            throw new IllegalArgumentException("Signal too large");
        }
        return new SignalMessage(msg.type(), msg.data(), user.id());
    }
}
