package com.mentor.platform;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.Test;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.messaging.simp.stomp.StompSession;

class ChatWebSocketTest extends WebSocketTestSupport {

    @Test
    void chatMessagesAreBroadcastAndSaved() throws Exception {
        String mentor = signup("MENTOR");
        String student = signup("STUDENT");
        String id = post("/api/sessions/create", mentor, Map.of("title", "Chat test"));
        post("/api/sessions/join", student, Map.of("sessionId", id));

        StompSession studentWs = connect(student);
        var studentChat = subscribe(studentWs, "/topic/session/" + id + "/chat");
        StompSession mentorWs = connect(mentor);

        mentorWs.send("/app/session/" + id + "/chat", Map.of("content", "  Hi, ready to start?  "));

        Map<String, Object> received = studentChat.poll(5, TimeUnit.SECONDS);
        assertThat(received).containsEntry("content", "Hi, ready to start?").containsEntry("senderName", "MENTOR");

        List<Map<String, Object>> history = rest().get().uri("/api/sessions/" + id + "/messages")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + student)
                .retrieve().body(new ParameterizedTypeReference<>() { });
        assertThat(history).hasSize(1);
        assertThat(history.get(0)).containsEntry("content", "Hi, ready to start?");
    }

    @Test
    void emptyMessageIsNotBroadcast() throws Exception {
        String mentor = signup("MENTOR");
        String id = post("/api/sessions/create", mentor, Map.of("title", "Errors"));
        StompSession ws = connect(mentor);
        var chat = subscribe(ws, "/topic/session/" + id + "/chat");

        ws.send("/app/session/" + id + "/chat", Map.of("content", "   "));

        assertThat(chat.poll(1, TimeUnit.SECONDS)).isNull(); // nothing broadcast
        assertThat(ws.isConnected()).isTrue();               // and the connection survives
    }
}
