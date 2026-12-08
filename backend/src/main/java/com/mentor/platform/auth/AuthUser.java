package com.mentor.platform.auth;

import java.util.UUID;

import com.mentor.platform.user.Role;

/**
 * "Who is calling?" for the current request. The JWT filter builds this from the
 * token, and controllers receive it with @AuthenticationPrincipal.
 */
public record AuthUser(UUID id, String email, Role role) {
}
