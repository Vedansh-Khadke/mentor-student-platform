package com.mentor.platform.session;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.mentor.platform.auth.AuthUser;
import com.mentor.platform.session.dto.CreateSessionRequest;
import com.mentor.platform.session.dto.SessionDto;
import com.mentor.platform.session.dto.SessionIdRequest;

import jakarta.validation.Valid;

/**
 * POST /api/sessions/create  (MENTOR)   {"title": "..."}        -> new session
 * POST /api/sessions/join    (logged in) {"sessionId": "..."}   -> join as the student
 * POST /api/sessions/end     (participant) {"sessionId": "..."} -> end it
 * GET  /api/sessions/{id}    (participant)                      -> details
 * GET  /api/sessions/mine    (logged in)                        -> my sessions, newest first
 */
@RestController
@RequestMapping("/api/sessions")
public class SessionController {

    private final SessionService sessionService;

    public SessionController(SessionService sessionService) {
        this.sessionService = sessionService;
    }

    @PostMapping("/create")
    @ResponseStatus(HttpStatus.CREATED)
    public SessionDto create(@AuthenticationPrincipal AuthUser me, @Valid @RequestBody CreateSessionRequest req) {
        return sessionService.create(me, req.title());
    }

    @PostMapping("/join")
    public SessionDto join(@AuthenticationPrincipal AuthUser me, @Valid @RequestBody SessionIdRequest req) {
        return sessionService.join(me, req.sessionId());
    }

    @PostMapping("/end")
    public SessionDto end(@AuthenticationPrincipal AuthUser me, @Valid @RequestBody SessionIdRequest req) {
        return sessionService.end(me, req.sessionId());
    }

    // "mine" is declared before "{id}" only for readability; Spring prefers exact paths anyway.
    @GetMapping("/mine")
    public List<SessionDto> mine(@AuthenticationPrincipal AuthUser me) {
        return sessionService.mine(me);
    }

    @GetMapping("/{id}")
    public SessionDto get(@AuthenticationPrincipal AuthUser me, @PathVariable UUID id) {
        return sessionService.get(me, id);
    }
}
