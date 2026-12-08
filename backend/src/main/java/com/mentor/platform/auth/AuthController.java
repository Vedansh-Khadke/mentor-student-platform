package com.mentor.platform.auth;

import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.mentor.platform.auth.dto.AuthResponse;
import com.mentor.platform.auth.dto.LoginRequest;
import com.mentor.platform.auth.dto.SignupRequest;
import com.mentor.platform.auth.dto.UserDto;

import jakarta.validation.Valid;

/**
 * POST /api/auth/signup  -> create account, returns token
 * POST /api/auth/login   -> returns token
 * GET  /api/auth/me      -> who am I? (needs token)
 * GET  /api/auth/mentor-only -> role check demo (needs a MENTOR token)
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/signup")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthResponse signup(@Valid @RequestBody SignupRequest request) {
        return authService.signup(request);
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request) {
        return authService.login(request);
    }

    @GetMapping("/me")
    public UserDto me(@AuthenticationPrincipal AuthUser user) {
        return authService.me(user);
    }

    // SecurityConfig only lets MENTOR tokens reach this. Students get 403 Forbidden.
    @GetMapping("/mentor-only")
    public Map<String, String> mentorOnly(@AuthenticationPrincipal AuthUser user) {
        return Map.of("message", "Hello mentor " + user.email() + ", role check works!");
    }
}
