package com.mentor.platform.realtime;

import java.security.Principal;
import java.util.Set;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageExceptionHandler;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.messaging.simp.annotation.SendToUser;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.mentor.platform.auth.AuthUser;
import com.mentor.platform.realtime.dto.CodeUpdate;
import com.mentor.platform.session.SessionService;

/**
 * The shared editor.
 *
 * Flow: user types -> browser sends to /app/session/{id}/code
 *       -> this method checks + stores it -> returns it to /topic/session/{id}/code
 *       -> both browsers receive it (each ignores its own message).
 */
@RestController
public class CodeSyncController {

    private static final int MAX_CODE_LENGTH = 100_000;
    private static final Set<String> LANGUAGES = Set.of("java", "javascript", "typescript", "python", "cpp", "c", "go", "sql", "html", "css");

    private final CodeService codeService;
    private final SessionService sessionService;

    public CodeSyncController(CodeService codeService, SessionService sessionService) {
        this.codeService = codeService;
        this.sessionService = sessionService;
    }

    @MessageMapping("/session/{sessionId}/code")
    @SendTo("/topic/session/{sessionId}/code")
    public CodeUpdate syncCode(@DestinationVariable UUID sessionId, @Payload CodeUpdate incoming, Principal principal) {
        AuthUser user = RealtimeUtils.authUser(principal);
        if (!sessionService.isOpenForParticipant(sessionId, user.id())) {
            throw new IllegalStateException("Not allowed to edit this session");
        }
        String code = incoming.code() == null ? "" : incoming.code();
        if (code.length() > MAX_CODE_LENGTH) {
            throw new IllegalArgumentException("Code too long");
        }
        String language = LANGUAGES.contains(incoming.language()) ? incoming.language() : CodeService.DEFAULT_LANGUAGE;

        CodeUpdate update = new CodeUpdate(code, language, user.id()); // server sets the sender, not the client
        codeService.update(sessionId, update);
        return update;
    }

    /** If a message above throws, the sender gets the error on /user/queue/errors. */
    @MessageExceptionHandler
    @SendToUser("/queue/errors")
    public String handleError(Exception e) {
        return e.getMessage();
    }

    /** REST: the latest code, loaded once when the room opens. */
    @GetMapping("/api/sessions/{id}/code")
    public CodeUpdate getCode(@AuthenticationPrincipal AuthUser me, @PathVariable UUID id) {
        if (!sessionService.isParticipant(id, me.id())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found");
        }
        return codeService.current(id);
    }
}
