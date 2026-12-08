package com.mentor.platform.session;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.mentor.platform.auth.AuthUser;
import com.mentor.platform.session.dto.SessionDto;
import com.mentor.platform.user.Role;
import com.mentor.platform.user.User;
import com.mentor.platform.user.UserRepository;

/**
 * All the session rules live here:
 *  - only mentors create sessions
 *  - one student per session; a second student gets "session is full"
 *  - ended sessions can't be joined
 *  - only the two participants can see or end a session
 *
 * @Transactional = each method runs in one database transaction, so either all
 * its changes are saved or none are. It also keeps the DB connection open while we
 * read the lazy mentor/student fields to build the DTO.
 */
@Service
@Transactional
public class SessionService {

    private final SessionRepository sessions;
    private final UserRepository users;

    public SessionService(SessionRepository sessions, UserRepository users) {
        this.sessions = sessions;
        this.users = users;
    }

    public SessionDto create(AuthUser me, String title) {
        Session session = new Session();
        session.setTitle(title.trim());
        session.setMentor(loadUser(me));
        return SessionDto.from(sessions.save(session));
    }

    public SessionDto join(AuthUser me, UUID sessionId) {
        Session session = load(sessionId);

        // The mentor opening their own link: nothing to change.
        if (session.getMentor().getId().equals(me.id())) {
            return SessionDto.from(session);
        }
        if (me.role() != Role.STUDENT) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only students can join someone else's session");
        }
        if (session.getStatus() == SessionStatus.ENDED) {
            throw new ResponseStatusException(HttpStatus.GONE, "This session has ended");
        }
        if (session.getStudent() != null) {
            if (session.getStudent().getId().equals(me.id())) {
                return SessionDto.from(session); // re-joining, e.g. after a page refresh
            }
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This session already has a student");
        }

        session.setStudent(loadUser(me));
        session.setStatus(SessionStatus.ACTIVE);
        session.setStartedAt(Instant.now());
        // No save() needed: inside a transaction, JPA notices the changes and writes them.
        return SessionDto.from(session);
    }

    public SessionDto end(AuthUser me, UUID sessionId) {
        Session session = loadAsParticipant(me, sessionId);
        if (session.getStatus() != SessionStatus.ENDED) {
            session.setStatus(SessionStatus.ENDED);
            session.setEndedAt(Instant.now());
        }
        return SessionDto.from(session);
    }

    @Transactional(readOnly = true)
    public SessionDto get(AuthUser me, UUID sessionId) {
        return SessionDto.from(loadAsParticipant(me, sessionId));
    }

    @Transactional(readOnly = true)
    public List<SessionDto> mine(AuthUser me) {
        return sessions.findByMentorIdOrStudentIdOrderByCreatedAtDesc(me.id(), me.id())
                .stream().map(SessionDto::from).toList();
    }

    private Session load(UUID id) {
        return sessions.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found"));
    }

    private Session loadAsParticipant(AuthUser me, UUID id) {
        Session session = load(id);
        if (!session.isParticipant(me.id())) {
            // 404 instead of 403 so strangers can't even tell the session exists.
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found");
        }
        return session;
    }

    private User loadUser(AuthUser me) {
        return users.findById(me.id())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User no longer exists"));
    }
}
