package com.mentor.platform.realtime;

import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.mentor.platform.auth.AuthUser;
import com.mentor.platform.session.SessionService;

/** GET /api/sessions/{id}/presence -> {"online": [userIds]} (the live version is on the WebSocket). */
@RestController
public class PresenceController {

    private final PresenceService presence;
    private final SessionService sessionService;

    public PresenceController(PresenceService presence, SessionService sessionService) {
        this.presence = presence;
        this.sessionService = sessionService;
    }

    @GetMapping("/api/sessions/{id}/presence")
    public Map<String, Set<UUID>> online(@AuthenticationPrincipal AuthUser me, @PathVariable UUID id) {
        if (!sessionService.isParticipant(id, me.id())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found");
        }
        return Map.of("online", presence.online(id));
    }
}
