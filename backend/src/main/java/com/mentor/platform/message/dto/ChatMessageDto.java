package com.mentor.platform.message.dto;

import java.time.Instant;
import java.util.UUID;

import com.mentor.platform.message.ChatMessage;

/** What the browser receives for each chat message. */
public record ChatMessageDto(UUID id, UUID senderId, String senderName, String content, Instant sentAt) {

    public static ChatMessageDto from(ChatMessage m) {
        return new ChatMessageDto(m.getId(), m.getSender().getId(), m.getSender().getName(), m.getContent(), m.getSentAt());
    }
}
