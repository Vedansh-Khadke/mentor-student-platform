package com.mentor.platform.realtime;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * The latest code of a session, so someone who refreshes or joins late sees it.
 * One row per session (session_id is the primary key).
 */
@Entity
@Table(name = "code_snapshots")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class CodeSnapshot {

    @Id
    @Column(name = "session_id")
    private UUID sessionId;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String code;

    @Column(nullable = false)
    private String language;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
