package com.mentor.platform;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import com.sun.net.httpserver.HttpServer;

/** Uses a small fake compiler service, so the tests are fast and work offline. */
class RunControllerTest extends WebSocketTestSupport {

    private static final String COMPILERS = """
            [{"name":"gcc-head-c"},{"name":"gcc-13.2.0-c"},{"name":"gcc-9.3.0"},{"name":"gcc-13.2.0"},
             {"name":"openjdk-jdk-21+35"},{"name":"openjdk-jdk-22+36"},{"name":"cpython-3.9.3"},{"name":"cpython-3.13.8"}]""";

    private static HttpServer fake;
    private static volatile String lastRequest;
    private static volatile int answerStatus;

    @DynamicPropertySource
    static void useFakeCompiler(DynamicPropertyRegistry registry) throws IOException {
        fake = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
        fake.createContext("/", exchange -> {
            boolean list = exchange.getRequestURI().getPath().equals("/api/list.json");
            if (!list) {
                lastRequest = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            }
            byte[] body = (list ? COMPILERS : """
                    {"status":"0","signal":"","compiler_message":"","program_output":"hi\\n","program_error":""}""")
                    .getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(list ? 200 : answerStatus, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        fake.start();
        registry.add("app.runner-url", () -> "http://localhost:" + fake.getAddress().getPort());
    }

    @AfterAll
    static void stop() {
        fake.stop(0);
    }

    @BeforeEach
    void reset() {
        lastRequest = null;
        answerStatus = 200;
    }

    private record Answer(int status, Map<String, Object> body) {
    }

    @SuppressWarnings("unchecked")
    private Answer run(String sessionId, String token, String language, String code) {
        return rest().post().uri("/api/sessions/" + sessionId + "/run")
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + token).contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("code", code, "language", language, "stdin", "7"))
                .exchange((req, res) -> new Answer(res.getStatusCode().value(), res.bodyTo(Map.class)));
    }

    @Test
    void bothPeopleSeeTheRunAndItsOutput() throws Exception {
        String mentor = signup("MENTOR");
        String student = signup("STUDENT");
        String id = post("/api/sessions/create", mentor, Map.of("title", "Run"));
        post("/api/sessions/join", student, Map.of("sessionId", id));
        var mentorRuns = subscribe(connect(mentor), "/topic/session/" + id + "/run");

        Answer answer = run(id, student, "java", "public class Main {\n    public static class Inner {}\n}");

        assertThat(answer.status()).isEqualTo(200);
        assertThat(answer.body()).containsEntry("state", "DONE");
        assertThat(mentorRuns.poll(5, TimeUnit.SECONDS)).containsEntry("state", "RUNNING").containsEntry("runByName", "STUDENT");
        Map<String, Object> done = mentorRuns.poll(5, TimeUnit.SECONDS);
        assertThat(done).containsEntry("state", "DONE");
        assertThat(done.get("result").toString()).contains("output=hi");
        // Newest compiler, "public" removed only from the top-level class, and stdin passed on.
        assertThat(lastRequest).contains("openjdk-jdk-22+36").contains("\"class Main").contains("public static class Inner")
                .contains("\"stdin\":\"7\"");
    }

    @Test
    void picksTheNewestVersionByNumber() {
        String mentor = signup("MENTOR");
        String id = post("/api/sessions/create", mentor, Map.of("title", "Run"));
        run(id, mentor, "python", "print(1)");
        assertThat(lastRequest).contains("cpython-3.13.8");
        run(id, mentor, "cpp", "int main(){}");
        assertThat(lastRequest).contains("\"gcc-13.2.0\"");
        run(id, mentor, "c", "int main(){}");
        assertThat(lastRequest).contains("\"gcc-13.2.0-c\"");
    }

    @Test
    void htmlIsSentBackAsPreviewWithoutTheCompiler() {
        String mentor = signup("MENTOR");
        String id = post("/api/sessions/create", mentor, Map.of("title", "Run"));
        assertThat(run(id, mentor, "html", "<h1>Hi</h1>").body())
                .containsEntry("state", "PREVIEW").containsEntry("preview", "<h1>Hi</h1>");
        assertThat(lastRequest).isNull();
    }

    @Test
    void brokenCompilerServiceGivesAClearError() {
        String mentor = signup("MENTOR");
        String id = post("/api/sessions/create", mentor, Map.of("title", "Run"));
        answerStatus = 500;
        Answer failed = run(id, mentor, "python", "print(1)");
        assertThat(failed.body()).containsEntry("state", "FAILED");
        assertThat(failed.body().get("error").toString()).contains("not answering");
        answerStatus = 200; // and the next run works again
        assertThat(run(id, mentor, "python", "print(1)").body()).containsEntry("state", "DONE");
    }

    @Test
    void strangersEndedSessionsAndUnknownLanguagesAreRefused() {
        String mentor = signup("MENTOR");
        String id = post("/api/sessions/create", mentor, Map.of("title", "Run"));
        assertThat(run(id, signup("STUDENT"), "python", "print(1)").status()).isEqualTo(404);
        assertThat(run(id, mentor, "cobol", "x").status()).isEqualTo(400);
        assertThat(run(id, mentor, "python", " ").status()).isEqualTo(400);
        post("/api/sessions/end", mentor, Map.of("sessionId", id));
        assertThat(run(id, mentor, "python", "print(1)").status()).isEqualTo(410);
        assertThat(lastRequest).isNull();
    }
}
