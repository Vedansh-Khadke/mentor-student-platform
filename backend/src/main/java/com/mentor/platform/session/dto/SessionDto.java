package com.mentor.platform.session.dto;

import java.time.Instant;
import java.util.UUID;

import com.mentor.platform.auth.dto.UserDto;
import com.mentor.platform.session.Session;
import com.mentor.platform.session.SessionStatus;

/** What the frontend sees about a session. student is null until someone joins. */
public record SessionDto(
        UUID id,
        String title,
        SessionStatus status,
        UserDto mentor,
        UserDto student,
        Instant createdAt,
        Instant startedAt,
        Instant endedAt) {

    public static SessionDto from(Session s) {
        return new SessionDto(
                s.getId(),
                s.getTitle(),
                s.getStatus(),
                UserDto.from(s.getMentor()),
                s.getStudent() == null ? null : UserDto.from(s.getStudent()),
                s.getCreatedAt(),
                s.getStartedAt(),
                s.getEndedAt());
    }
}
