package com.mentor.platform.session.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Body of POST /api/sessions/create, e.g. {"title": "Java basics"} */
public record CreateSessionRequest(@NotBlank @Size(max = 120) String title) {
}
