package com.mentor.platform.auth.dto;

import java.util.UUID;

import com.mentor.platform.user.Role;
import com.mentor.platform.user.User;

/**
 * What we send to the frontend about a user. A DTO (Data Transfer Object) keeps
 * private fields like passwordHash from ever leaving the server.
 */
public record UserDto(UUID id, String name, String email, Role role) {

    public static UserDto from(User user) {
        return new UserDto(user.getId(), user.getName(), user.getEmail(), user.getRole());
    }
}
