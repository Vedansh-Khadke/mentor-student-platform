package com.mentor.platform.message;

import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.mentor.platform.message.dto.ChatMessageDto;
import com.mentor.platform.session.SessionRepository;
import com.mentor.platform.session.SessionService;
import com.mentor.platform.user.UserRepository;

@Service
@Transactional
public class ChatService {

    public static final int MAX_LENGTH = 2000;

    private final ChatMessageRepository messages;
    private final SessionRepository sessions;
    private final UserRepository users;
    private final SessionService sessionService;

    public ChatService(ChatMessageRepository messages, SessionRepository sessions,
                       UserRepository users, SessionService sessionService) {
        this.messages = messages;
        this.sessions = sessions;
        this.users = users;
        this.sessionService = sessionService;
    }

    /** Save a message and return it, ready to broadcast. */
    public ChatMessageDto send(UUID sessionId, UUID senderId, String rawContent) {
        if (!sessionService.isOpenForParticipant(sessionId, senderId)) {
            throw new IllegalStateException("You can't send messages in this session");
        }
        String content = rawContent == null ? "" : rawContent.strip();
        if (content.isEmpty()) {
            throw new IllegalArgumentException("Message is empty");
        }
        if (content.length() > MAX_LENGTH) {
            throw new IllegalArgumentException("Message is too long (max " + MAX_LENGTH + " characters)");
        }
        ChatMessage m = new ChatMessage();
        // getReferenceById doesn't run a query; it just points at the row by id.
        m.setSession(sessions.getReferenceById(sessionId));
        m.setSender(users.findById(senderId).orElseThrow());
        m.setContent(content);
        return ChatMessageDto.from(messages.save(m));
    }

    /** All messages of a session, oldest first (shown when the room opens). */
    @Transactional(readOnly = true)
    public List<ChatMessageDto> history(UUID sessionId, UUID userId) {
        if (!sessionService.isParticipant(sessionId, userId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found");
        }
        return messages.findBySession_IdOrderBySentAtAsc(sessionId).stream().map(ChatMessageDto::from).toList();
    }
}
