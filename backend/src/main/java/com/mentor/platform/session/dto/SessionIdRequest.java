package com.mentor.platform.session.dto;

import java.util.UUID;

import jakarta.validation.constraints.NotNull;

/** Body of POST /api/sessions/join and /api/sessions/end, e.g. {"sessionId": "..."} */
public record SessionIdRequest(@NotNull UUID sessionId) {
}
