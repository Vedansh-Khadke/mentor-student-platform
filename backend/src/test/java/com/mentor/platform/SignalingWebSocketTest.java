package com.mentor.platform;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.Test;
import org.springframework.messaging.simp.stomp.StompSession;

class SignalingWebSocketTest extends WebSocketTestSupport {

    @Test
    @SuppressWarnings("unchecked")
    void offerIsRelayedToTheOtherParticipant() throws Exception {
        String mentor = signup("MENTOR");
        String student = signup("STUDENT");
        String id = post("/api/sessions/create", mentor, Map.of("title", "Video"));
        post("/api/sessions/join", student, Map.of("sessionId", id));

        StompSession studentWs = connect(student);
        var studentSignals = subscribe(studentWs, "/topic/session/" + id + "/signal");
        StompSession mentorWs = connect(mentor);

        mentorWs.send("/app/session/" + id + "/signal",
                Map.of("type", "offer", "data", Map.of("type", "offer", "sdp", "v=0 fake-sdp")));

        Map<String, Object> received = studentSignals.poll(5, TimeUnit.SECONDS);
        assertThat(received).containsEntry("type", "offer");
        assertThat((Map<String, Object>) received.get("data")).containsEntry("sdp", "v=0 fake-sdp");
        assertThat(received.get("senderId")).isNotNull();
    }

    @Test
    void unknownSignalTypeIsDropped() throws Exception {
        String mentor = signup("MENTOR");
        String id = post("/api/sessions/create", mentor, Map.of("title", "Video"));
        StompSession ws = connect(mentor);
        var signals = subscribe(ws, "/topic/session/" + id + "/signal");

        ws.send("/app/session/" + id + "/signal", Map.of("type", "hack"));

        assertThat(signals.poll(1, TimeUnit.SECONDS)).isNull();
    }
}
