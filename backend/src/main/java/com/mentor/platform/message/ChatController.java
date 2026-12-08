package com.mentor.platform.message;

import java.security.Principal;
import java.util.List;
import java.util.UUID;

import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import com.mentor.platform.auth.AuthUser;
import com.mentor.platform.message.dto.ChatMessageDto;
import com.mentor.platform.message.dto.SendChatRequest;
import com.mentor.platform.realtime.RealtimeUtils;

/**
 * Chat uses the same pattern as the editor:
 *   send to /app/session/{id}/chat -> saved -> broadcast on /topic/session/{id}/chat
 * The difference: every message is stored, so the history survives a refresh.
 */
@RestController
public class ChatController {

    private final ChatService chatService;

    public ChatController(ChatService chatService) {
        this.chatService = chatService;
    }

    @MessageMapping("/session/{sessionId}/chat")
    @SendTo("/topic/session/{sessionId}/chat")
    public ChatMessageDto send(@DestinationVariable UUID sessionId, @Payload SendChatRequest req, Principal principal) {
        AuthUser user = RealtimeUtils.authUser(principal);
        return chatService.send(sessionId, user.id(), req.content());
    }

    @GetMapping("/api/sessions/{id}/messages")
    public List<ChatMessageDto> history(@AuthenticationPrincipal AuthUser me, @PathVariable UUID id) {
        return chatService.history(id, me.id());
    }
}
