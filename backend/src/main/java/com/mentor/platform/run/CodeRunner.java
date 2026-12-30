package com.mentor.platform.run;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import com.mentor.platform.run.dto.RunResult;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Runs code on Compiler Explorer (https://godbolt.org), a free online compiler with a public API:
 * https://github.com/compiler-explorer/compiler-explorer/blob/main/docs/API.md
 *
 * Why not run it on our own server? The code could read our database password, delete files
 * or loop forever. Compiler Explorer runs every program in a locked-down sandbox made for this.
 */
@Component
public class CodeRunner {

    /** The run service is down, busy or unreachable (not a mistake in the user's code). */
    public static class RunnerUnavailableException extends RuntimeException {
        public RunnerUnavailableException(String message, Throwable cause) {
            super(message, cause);
        }
    }

    private record Compiler(String language, String id) {
    }

    private static final String PYTHON = "python312";

    // Our language name -> Compiler Explorer's names. All ids: https://godbolt.org/api/compilers/java
    private static final Map<String, Compiler> COMPILERS = Map.of(
            "java", new Compiler("java", "java2102"),
            "python", new Compiler("python", PYTHON),
            "cpp", new Compiler("c++", "g142"),
            "c", new Compiler("c", "cg142"),
            "go", new Compiler("go", "gl1260"),
            "sql", new Compiler("python", PYTHON)); // see SQL_SCRIPT

    // The service saves Java code as example.java, and Java only allows "public class Main" in Main.java.
    // Dropping "public" from top-level types avoids that error and changes nothing else.
    private static final Pattern PUBLIC_TYPE = Pattern.compile(
            "^public\\s+(?=(?:(?:final|abstract|sealed|strictfp)\\s+)*(?:class|interface|enum|record)\\b)", Pattern.MULTILINE);

    // There is no SQL compiler, but Python has a small database (SQLite) built in.
    // This script runs the SQL it gets as input, on an empty database, and prints the rows.
    private static final String SQL_SCRIPT = """
            import sqlite3, sys
            db = sqlite3.connect(":memory:", isolation_level=None)
            statement = ""
            def run(sql):
                rows = db.execute(sql)
                if rows.description:
                    print(" | ".join(column[0] for column in rows.description))
                    for row in rows:
                        print(" | ".join("NULL" if v is None else str(v) for v in row))
                    print()
            try:
                for part in sys.stdin.read().split(";"):
                    statement += part + ";"
                    if sqlite3.complete_statement(statement):
                        run(statement)
                        statement = ""
                if statement.strip(" \\n\\t\\r;"):
                    run(statement)
            except sqlite3.Error as e:
                sys.stdout.flush()
                sys.exit(f"SQL error: {e}")
            """;

    private static final Pattern TERMINAL_COLORS = Pattern.compile("\u001B\\[[0-9;]*[A-Za-z]");
    private static final int BYPASS_RESULT_CACHE = 2; // really run it again, or random numbers and clocks would repeat
    private static final int MAX_OUTPUT = 50_000;
    private static final Logger log = LoggerFactory.getLogger(CodeRunner.class);

    private final RestClient http;
    private final JsonMapper json;

    public CodeRunner(@Value("${app.runner-url}") String runnerUrl, JsonMapper json) {
        this.json = json;
        var requests = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build());
        requests.setReadTimeout(Duration.ofSeconds(75)); // programs are stopped after 20 s, but Go takes 20-40 s to build
        this.http = RestClient.builder().baseUrl(runnerUrl).requestFactory(requests).build();
    }

    public boolean supports(String language) {
        return COMPILERS.containsKey(language);
    }

    public RunResult run(String language, String code, String stdin) {
        Compiler compiler = COMPILERS.get(language);
        String source = switch (language) {
            case "java" -> PUBLIC_TYPE.matcher(code).replaceAll("");
            case "sql" -> SQL_SCRIPT;
            default -> code;
        };
        String input = language.equals("sql") ? code : stdin;
        var body = Map.of(
                "lang", compiler.language(),
                "source", source,
                "bypassCache", BYPASS_RESULT_CACHE,
                "options", Map.of(
                        "userArguments", "",
                        "compilerOptions", Map.of("executorRequest", true),
                        "filters", Map.of("execute", true),
                        "executeParameters", Map.of("args", List.of(), "stdin", input)));
        try {
            JsonNode res = http.post().uri("/api/compiler/{id}/compile", compiler.id())
                    .contentType(MediaType.APPLICATION_JSON).accept(MediaType.APPLICATION_JSON)
                    // Sent as ready-made text so the request has a Content-Length, which simple servers need.
                    .body(json.writeValueAsString(body))
                    .retrieve().body(JsonNode.class);
            if (res == null || !res.has("code")) {
                throw new IllegalStateException("Unexpected answer");
            }
            int exitCode = res.path("code").asInt();
            boolean timedOut = res.path("timedOut").asBoolean();
            if (!res.path("didExecute").asBoolean()) {
                JsonNode build = res.path("buildResult");
                return new RunResult(text(build, "stdout") + text(build, "stderr"), "", "", exitCode, timedOut);
            }
            return new RunResult("", text(res, "stdout"), text(res, "stderr"), exitCode, timedOut);
        } catch (RestClientException | IllegalStateException e) {
            log.warn("Code runner failed: {}", e.getMessage());
            throw new RunnerUnavailableException("The code runner is not answering right now. Try again in a moment.", e);
        }
    }

    /** The service sends output as a list of lines: [{"text": "Hello"}, {"text": "World"}] */
    private static String text(JsonNode node, String field) {
        String s = node.path(field).valueStream()
                .map(line -> line.path("text").asString("") + "\n")
                .collect(Collectors.joining());
        s = TERMINAL_COLORS.matcher(s).replaceAll("");
        return s.length() <= MAX_OUTPUT ? s : s.substring(0, MAX_OUTPUT) + "\n… output cut off, it was too long\n";
    }
}
