package com.mentor.platform;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.Test;
import org.springframework.messaging.simp.stomp.StompSession;

class PresenceWebSocketTest extends WebSocketTestSupport {

    @Test
    @SuppressWarnings("unchecked")
    void presenceGoesOnlineAndOffline() throws Exception {
        String mentor = signup("MENTOR");
        String student = signup("STUDENT");
        String id = post("/api/sessions/create", mentor, Map.of("title", "Presence"));
        post("/api/sessions/join", student, Map.of("sessionId", id));

        StompSession mentorWs = connect(mentor);
        var presence = subscribe(mentorWs, "/topic/session/" + id + "/presence");
        subscribe(mentorWs, "/topic/session/" + id + "/status");
        assertThat((List<String>) presence.poll(5, TimeUnit.SECONDS).get("online")).hasSize(1);

        StompSession studentWs = connect(student);
        subscribe(studentWs, "/topic/session/" + id + "/status");
        assertThat((List<String>) presence.poll(5, TimeUnit.SECONDS).get("online")).hasSize(2);

        studentWs.disconnect();
        assertThat((List<String>) presence.poll(5, TimeUnit.SECONDS).get("online")).hasSize(1);
    }
}
