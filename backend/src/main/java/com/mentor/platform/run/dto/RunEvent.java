package com.mentor.platform.run.dto;

import java.util.UUID;

/**
 * Sent to both people on /topic/session/{id}/run.
 * One run sends two events with the same runId: first RUNNING, then DONE, PREVIEW or FAILED.
 *
 * @param result  filled in when state is DONE
 * @param preview the HTML, CSS or JavaScript when state is PREVIEW (each browser runs it itself)
 * @param error   what went wrong when state is FAILED (the run service itself had a problem)
 */
public record RunEvent(UUID runId, State state, String language, UUID runById, String runByName,
                       RunResult result, String preview, String error) {

    public enum State { RUNNING, DONE, PREVIEW, FAILED }
}
