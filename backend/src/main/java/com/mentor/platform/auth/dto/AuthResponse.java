package com.mentor.platform.auth.dto;

/** Returned after signup or login: the JWT to send on later requests, plus the user. */
public record AuthResponse(String token, UserDto user) {
}
