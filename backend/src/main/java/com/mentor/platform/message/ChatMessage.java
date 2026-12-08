package com.mentor.platform.message;

import java.time.Instant;
import java.util.UUID;

import com.mentor.platform.session.Session;
import com.mentor.platform.user.User;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * One chat message = one row in the "messages" table.
 * (Named ChatMessage in Java because "Message" clashes with Spring's own Message class.)
 * The index makes "all messages of session X, oldest first" fast.
 */
@Entity
@Table(name = "messages", indexes = @Index(name = "idx_messages_session", columnList = "session_id, sent_at"))
@Getter
@Setter
@NoArgsConstructor
public class ChatMessage {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "session_id")
    private Session session;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "sender_id")
    private User sender;

    @Column(name = "message", nullable = false, length = 2000)
    private String content;

    @Column(name = "sent_at", nullable = false)
    private Instant sentAt = Instant.now();
}
