package com.mentor.platform.session;

/**
 * Life cycle of a session:
 * WAITING (mentor created it, no student yet) -> ACTIVE (student joined) -> ENDED.
 */
public enum SessionStatus {
    WAITING,
    ACTIVE,
    ENDED
}
