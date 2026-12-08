package com.mentor.platform.message;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ChatMessageRepository extends JpaRepository<ChatMessage, UUID> {

    // "Session_Id" walks into the session relation: WHERE session_id = ? ORDER BY sent_at
    List<ChatMessage> findBySession_IdOrderBySentAtAsc(UUID sessionId);
}
