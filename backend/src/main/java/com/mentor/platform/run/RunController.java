package com.mentor.platform.run;

import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.mentor.platform.auth.AuthUser;
import com.mentor.platform.run.dto.RunEvent;
import com.mentor.platform.run.dto.RunEvent.State;
import com.mentor.platform.run.dto.RunRequest;
import com.mentor.platform.session.SessionService;

import jakarta.validation.Valid;

/**
 * The Run button.
 *
 * Flow: POST /api/sessions/{id}/run -> tell both people "running" -> run the code in a sandbox
 *       -> send the result to both people on /topic/session/{id}/run.
 * The result is also the answer to the POST, so whoever pressed Run always gets it.
 */
@RestController
public class RunController {

    private static final Set<String> PREVIEW_LANGUAGES = Set.of("html", "css", "javascript", "typescript");

    private final CodeRunner runner;
    private final SessionService sessionService;
    private final SimpMessagingTemplate messaging;
    private final Set<UUID> running = ConcurrentHashMap.newKeySet(); // sessions with a run in progress

    public RunController(CodeRunner runner, SessionService sessionService, SimpMessagingTemplate messaging) {
        this.runner = runner;
        this.sessionService = sessionService;
        this.messaging = messaging;
    }

    @PostMapping("/api/sessions/{id}/run")
    public RunEvent run(@AuthenticationPrincipal AuthUser me, @PathVariable UUID id, @Valid @RequestBody RunRequest req) {
        if (!sessionService.isParticipant(id, me.id())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found");
        }
        if (!sessionService.isOpenForParticipant(id, me.id())) {
            throw new ResponseStatusException(HttpStatus.GONE, "This session has ended");
        }
        boolean preview = PREVIEW_LANGUAGES.contains(req.language());
        if (!preview && !runner.supports(req.language())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This language can't be run");
        }
        // One run at a time per session, so nobody can flood the free service.
        if (!running.add(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Code is already running in this session");
        }
        try {
            UUID runId = UUID.randomUUID();
            String name = sessionService.participantName(id, me.id());
            if (preview) {
                // These run in the browser anyway, so each browser runs them itself, in a sandbox.
                return broadcast(id, new RunEvent(runId, State.PREVIEW, req.language(), me.id(), name, null, req.code(), null));
            }
            broadcast(id, new RunEvent(runId, State.RUNNING, req.language(), me.id(), name, null, null, null));
            try {
                var result = runner.run(req.language(), req.code(), req.stdin() == null ? "" : req.stdin());
                return broadcast(id, new RunEvent(runId, State.DONE, req.language(), me.id(), name, result, null, null));
            } catch (RuntimeException e) {
                // Always send a final event, or the other person would see "Running…" forever.
                String message = e instanceof CodeRunner.RunnerUnavailableException ? e.getMessage() : "Something went wrong while running the code.";
                return broadcast(id, new RunEvent(runId, State.FAILED, req.language(), me.id(), name, null, null, message));
            }
        } finally {
            running.remove(id);
        }
    }

    private RunEvent broadcast(UUID sessionId, RunEvent event) {
        messaging.convertAndSend("/topic/session/" + sessionId + "/run", event);
        return event;
    }
}
