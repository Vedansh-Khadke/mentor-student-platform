package com.mentor.platform;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;

import org.springframework.http.HttpHeaders;
import org.springframework.messaging.simp.stomp.StompHeaders;
import org.springframework.messaging.simp.stomp.StompSession;
import org.springframework.messaging.simp.stomp.StompSessionHandlerAdapter;
import org.junit.jupiter.api.Test;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.messaging.WebSocketStompClient;
import org.springframework.web.socket.sockjs.client.SockJsClient;
import org.springframework.web.socket.sockjs.client.WebSocketTransport;

class CodeSyncWebSocketTest extends WebSocketTestSupport {

    @Test
    void codeTypedByMentorReachesStudent() throws Exception {
        String mentor = signup("MENTOR");
        String student = signup("STUDENT");
        String id = post("/api/sessions/create", mentor, Map.of("title", "WS test"));

        StompSession mentorWs = connect(mentor);
        var mentorStatus = subscribe(mentorWs, "/topic/session/" + id + "/status");

        post("/api/sessions/join", student, Map.of("sessionId", id));
        assertThat(mentorStatus.poll(5, TimeUnit.SECONDS)).containsEntry("status", "ACTIVE");

        StompSession studentWs = connect(student);
        var studentCode = subscribe(studentWs, "/topic/session/" + id + "/code");

        mentorWs.send("/app/session/" + id + "/code", Map.of("code", "int x = 42;", "language", "java"));

        Map<String, Object> received = studentCode.poll(5, TimeUnit.SECONDS);
        assertThat(received).containsEntry("code", "int x = 42;").containsEntry("language", "java");
        assertThat(received.get("senderId")).isNotNull();

        // The latest code is also available over REST for late joiners.
        @SuppressWarnings("unchecked")
        Map<String, Object> current = rest().get().uri("/api/sessions/" + id + "/code")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + student).retrieve().body(Map.class);
        assertThat(current).containsEntry("code", "int x = 42;");
    }

    @Test
    void connectWithoutTokenIsRefused() {
        var client = new WebSocketStompClient(new SockJsClient(List.of(new WebSocketTransport(new StandardWebSocketClient()))));
        CompletableFuture<StompSession> future = client.connectAsync("http://localhost:" + port + "/ws",
                new WebSocketHttpHeaders(), new StompHeaders(), new StompSessionHandlerAdapter() { });
        assertThatThrownBy(() -> future.get(5, TimeUnit.SECONDS)).isNotNull();
    }

    @Test
    void strangerCannotListenToASession() throws Exception {
        String id = post("/api/sessions/create", signup("MENTOR"), Map.of("title", "private"));
        StompSession stranger = connect(signup("STUDENT"));
        subscribe(stranger, "/topic/session/" + id + "/code");
        Thread.sleep(500);
        // The server answers a forbidden SUBSCRIBE with an ERROR frame and closes the connection.
        assertThat(stranger.isConnected()).isFalse();
    }
}
