package com.mentor.platform.run;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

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
 * Runs code on Wandbox (https://wandbox.org), a free online compiler.
 *
 * Why not run it on our own server? The code could read our database password, delete files
 * or loop forever. Wandbox runs every program in a locked-down sandbox made for this.
 */
@Component
public class CodeRunner {

    /** The run service is down, busy or unreachable (not a mistake in the user's code). */
    public static class RunnerUnavailableException extends RuntimeException {
        public RunnerUnavailableException(String message, Throwable cause) {
            super(message, cause);
        }
    }

    // Our language name -> what the matching Wandbox compiler names look like.
    // The version numbers change over time, so we look up the newest one instead of fixing it here.
    private static final Map<String, Pattern> COMPILERS = Map.of(
            "java", Pattern.compile("openjdk-(?:jdk-)?([\\d.]+).*"),
            "python", Pattern.compile("cpython-(3[\\d.]+)"),
            "javascript", Pattern.compile("nodejs-([\\d.]+)"),
            "typescript", Pattern.compile("typescript-([\\d.]+).*"),
            "cpp", Pattern.compile("gcc-([\\d.]+)"),
            "c", Pattern.compile("gcc-([\\d.]+)-c"),
            "go", Pattern.compile("go-([\\d.]+)"),
            "sql", Pattern.compile("sqlite-([\\d.]+)"));

    // Wandbox saves Java code as prog.java, and Java only allows "public class Main" in Main.java.
    // Dropping "public" from top-level types avoids that error and changes nothing else.
    private static final Pattern PUBLIC_TYPE = Pattern.compile(
            "^public\\s+(?=(?:(?:final|abstract|sealed|strictfp)\\s+)*(?:class|interface|enum|record)\\b)", Pattern.MULTILINE);

    private static final int MAX_OUTPUT = 50_000;

    private static final Logger log = LoggerFactory.getLogger(CodeRunner.class);

    private final RestClient http;
    private final JsonMapper json;
    private volatile List<String> compilerNames; // loaded once, on the first run

    public CodeRunner(@Value("${app.runner-url}") String runnerUrl, JsonMapper json) {
        this.json = json;
        var requests = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build());
        requests.setReadTimeout(Duration.ofSeconds(45));
        this.http = RestClient.builder().baseUrl(runnerUrl).requestFactory(requests).build();
    }

    public boolean supports(String language) {
        return COMPILERS.containsKey(language);
    }

    public RunResult run(String language, String code, String stdin) {
        try {
            String source = language.equals("java") ? PUBLIC_TYPE.matcher(code).replaceAll("") : code;
            JsonNode res = http.post().uri("/api/compile.json")
                    .contentType(MediaType.APPLICATION_JSON)
                    // Sent as ready-made text so the request has a Content-Length, which simple servers need.
                    .body(json.writeValueAsString(Map.of("compiler", newestCompiler(language), "code", source, "stdin", stdin)))
                    .retrieve().body(JsonNode.class);
            if (res == null) {
                throw new IllegalStateException("Empty answer");
            }
            return new RunResult(text(res, "compiler_message"), text(res, "program_output"), text(res, "program_error"),
                    res.path("status").asInt(0), text(res, "signal"));
        } catch (RestClientException | IllegalStateException e) {
            compilerNames = null; // maybe our compiler was retired: load a fresh list next time
            log.warn("Code runner failed: {}", e.getMessage());
            throw new RunnerUnavailableException("The code runner is not answering right now. Try again in a moment.", e);
        }
    }

    private String newestCompiler(String language) {
        Pattern pattern = COMPILERS.get(language);
        return compilerNames().stream()
                .filter(name -> pattern.matcher(name).matches())
                .max((a, b) -> Arrays.compare(version(pattern, a), version(pattern, b)))
                .orElseThrow(() -> new IllegalStateException("No compiler for " + language));
    }

    /** "cpython-3.13.8" -> [3, 13, 8], so 3.13 counts as newer than 3.9. */
    private static int[] version(Pattern pattern, String name) {
        var m = pattern.matcher(name);
        m.matches();
        return Arrays.stream(m.group(1).split("\\.")).filter(s -> !s.isEmpty()).mapToInt(Integer::parseInt).toArray();
    }

    private List<String> compilerNames() {
        List<String> names = compilerNames;
        if (names == null) {
            JsonNode list = http.get().uri("/api/list.json").retrieve().body(JsonNode.class);
            if (list == null) {
                throw new IllegalStateException("Empty compiler list");
            }
            names = list.valueStream().map(c -> text(c, "name")).toList();
            compilerNames = names;
        }
        return names;
    }

    private static String text(JsonNode node, String field) {
        String s = node.path(field).asString("");
        return s.length() <= MAX_OUTPUT ? s : s.substring(0, MAX_OUTPUT) + "\n… output cut off, it was too long";
    }
}
