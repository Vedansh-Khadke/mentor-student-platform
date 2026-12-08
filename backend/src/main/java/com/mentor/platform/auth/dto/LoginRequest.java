package com.mentor.platform.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

/** JSON body of POST /api/auth/login. */
public record LoginRequest(@NotBlank @Email String email, @NotBlank String password) {
}
