package com.mentor.platform.auth;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.mentor.platform.auth.dto.AuthResponse;
import com.mentor.platform.auth.dto.LoginRequest;
import com.mentor.platform.auth.dto.SignupRequest;
import com.mentor.platform.auth.dto.UserDto;
import com.mentor.platform.user.User;
import com.mentor.platform.user.UserRepository;

/** Business rules for signup and login. The controller only handles HTTP. */
@Service
public class AuthService {

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(UserRepository users, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    public AuthResponse signup(SignupRequest req) {
        String email = req.email().trim().toLowerCase();
        if (users.existsByEmail(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists");
        }
        User user = new User();
        user.setName(req.name().trim());
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setRole(req.role());
        users.save(user);
        return new AuthResponse(jwtService.createToken(user), UserDto.from(user));
    }

    public AuthResponse login(LoginRequest req) {
        User user = users.findByEmail(req.email().trim().toLowerCase())
                .filter(u -> passwordEncoder.matches(req.password(), u.getPasswordHash()))
                // Same message for "no such email" and "wrong password", so attackers
                // can't find out which emails are registered.
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Wrong email or password"));
        return new AuthResponse(jwtService.createToken(user), UserDto.from(user));
    }

    public UserDto me(AuthUser authUser) {
        return users.findById(authUser.id())
                .map(UserDto::from)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User no longer exists"));
    }
}
