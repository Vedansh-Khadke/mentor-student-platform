package com.mentor.platform.session;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import org.springframework.messaging.simp.SimpMessagingTemplate;

import com.mentor.platform.auth.AuthUser;
import com.mentor.platform.realtime.CodeService;
import com.mentor.platform.session.dto.SessionDto;
import com.mentor.platform.user.Role;
import com.mentor.platform.user.User;
import com.mentor.platform.user.UserRepository;

/**
 * All the session rules live here:
 *  - only mentors create sessions
 *  - one student per session; a second student gets "session is full"
 *  - ended sessions can't be joined, but their mentor and student can still open them to read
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
    private final SimpMessagingTemplate messaging;
    private final CodeService codeService;

    public SessionService(SessionRepository sessions, UserRepository users,
                          SimpMessagingTemplate messaging, CodeService codeService) {
        this.sessions = sessions;
        this.users = users;
        this.messaging = messaging;
        this.codeService = codeService;
    }

    /**
     * Tell everyone in the room that the session changed (student joined / session ended).
     * This replaces the 3-second polling from Step 3.
     */
    private SessionDto broadcast(SessionDto dto) {
        messaging.convertAndSend("/topic/session/" + dto.id() + "/status", dto);
        return dto;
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
        // The student of this session coming back: a page refresh, or reading it after it ended.
        // This must stay above the ENDED check, which is only for people who never joined.
        if (session.isParticipant(me.id())) {
            return SessionDto.from(session);
        }
        if (me.role() != Role.STUDENT) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only students can join someone else's session");
        }
        if (session.getStatus() == SessionStatus.ENDED) {
            throw new ResponseStatusException(HttpStatus.GONE, "This session has ended");
        }
        if (session.getStudent() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This session already has a student");
        }

        session.setStudent(loadUser(me));
        session.setStatus(SessionStatus.ACTIVE);
        session.setStartedAt(Instant.now());
        // No save() needed: inside a transaction, JPA notices the changes and writes them.
        return broadcast(SessionDto.from(session));
    }

    public SessionDto end(AuthUser me, UUID sessionId) {
        Session session = loadAsParticipant(me, sessionId);
        if (session.getStatus() != SessionStatus.ENDED) {
            session.setStatus(SessionStatus.ENDED);
            session.setEndedAt(Instant.now());
            codeService.flushAndForget(sessionId);
            return broadcast(SessionDto.from(session));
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

    /** Used by the WebSocket security check: may this user listen to this session? */
    @Transactional(readOnly = true)
    public boolean isParticipant(UUID sessionId, UUID userId) {
        return sessions.findById(sessionId).map(s -> s.isParticipant(userId)).orElse(false);
    }

    /** May this user still change things in this session (participant and not ended)? */
    @Transactional(readOnly = true)
    public boolean isOpenForParticipant(UUID sessionId, UUID userId) {
        return sessions.findById(sessionId)
                .map(s -> s.isParticipant(userId) && s.getStatus() != SessionStatus.ENDED)
                .orElse(false);
    }

    /** The display name of the mentor or student of this session. */
    @Transactional(readOnly = true)
    public String participantName(UUID sessionId, UUID userId) {
        Session s = load(sessionId);
        User user = s.getMentor().getId().equals(userId) ? s.getMentor() : s.getStudent();
        return user.getName();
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
