package com.mentor.platform.run.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** What the browser sends when someone presses Run. stdin = text the program can read as keyboard input. */
public record RunRequest(
        @NotBlank @Size(max = 100_000) String code,
        @NotNull String language,
        @Size(max = 10_000) String stdin) {
}
