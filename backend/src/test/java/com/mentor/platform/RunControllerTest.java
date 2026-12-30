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

    private static final String RAN = """
            {"code":0,"didExecute":true,"timedOut":false,"stdout":[{"text":"hi"},{"text":"there"}],"stderr":[]}""";
    private static final String DID_NOT_COMPILE = """
            {"code":1,"didExecute":false,"stdout":[],"stderr":[{"text":"same error again"}],
             "buildResult":{"code":1,"stdout":[],"stderr":[{"text":"\\u001b[31merror:\\u001b[0m missing ;"}]}}""";

    private static HttpServer fake;
    private static volatile String lastRequest;
    private static volatile String lastPath;
    private static volatile int answerStatus;
    private static volatile String answer;

    @DynamicPropertySource
    static void useFakeCompiler(DynamicPropertyRegistry registry) throws IOException {
        fake = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
        fake.createContext("/", exchange -> {
            lastPath = exchange.getRequestURI().getPath();
            lastRequest = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            byte[] body = answer.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(answerStatus, body.length);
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
        answer = RAN;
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
        assertThat(done.get("result").toString()).contains("output=hi\nthere\n");
        // "public" is removed only from the top-level class, and stdin is passed on.
        assertThat(lastPath).startsWith("/api/compiler/java");
        assertThat(lastRequest).contains("\"class Main").contains("public static class Inner")
                .contains("\"stdin\":\"7\"");
    }

    @Test
    void compilerErrorsAreShownOnceAndWithoutColorCodes() {
        String mentor = signup("MENTOR");
        String id = post("/api/sessions/create", mentor, Map.of("title", "Run"));
        answer = DID_NOT_COMPILE;
        Object result = run(id, mentor, "cpp", "int main(){}").body().get("result");
        assertThat(result).isEqualTo(Map.of("compileOutput", "error: missing ;\n", "output", "", "errorOutput", "",
                "exitCode", 1, "timedOut", false));
    }

    @Test
    void webCodeIsSentBackAsPreviewWithoutTheCompiler() {
        String mentor = signup("MENTOR");
        String id = post("/api/sessions/create", mentor, Map.of("title", "Run"));
        assertThat(run(id, mentor, "html", "<h1>Hi</h1>").body())
                .containsEntry("state", "PREVIEW").containsEntry("preview", "<h1>Hi</h1>");
        assertThat(run(id, mentor, "javascript", "console.log(1)").body()).containsEntry("state", "PREVIEW");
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
