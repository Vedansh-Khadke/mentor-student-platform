package com.mentor.platform.common;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * The wake-up call. Render's free plan puts the server to sleep after 15 minutes without a visit
 * from the internet, so every 5 minutes the server visits its own public address.
 *
 * It calls /api/health, which doesn't use the database, so Neon can still sleep.
 * On your own computer there is no public address, so this does nothing.
 */
@Component
public class KeepAwakeJob {

    private static final Logger log = LoggerFactory.getLogger(KeepAwakeJob.class);

    private final String publicUrl;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

    public KeepAwakeJob(@Value("${app.public-url}") String publicUrl) {
        this.publicUrl = publicUrl;
    }

    @Scheduled(initialDelayString = "${app.keep-awake-every}", fixedRateString = "${app.keep-awake-every}")
    public void ping() {
        if (publicUrl.isBlank()) {
            return;
        }
        HttpRequest request = HttpRequest.newBuilder(URI.create(publicUrl + "/api/health"))
                .timeout(Duration.ofSeconds(30))
                .build();
        // sendAsync doesn't wait for the answer, so a slow ping can't hold up the job that saves code.
        http.sendAsync(request, HttpResponse.BodyHandlers.discarding())
                .whenComplete((response, error) -> {
                    if (error != null) {
                        log.warn("Wake-up call failed: {}", error.toString());
                    } else if (response.statusCode() != 200) {
                        log.warn("Wake-up call got status {}", response.statusCode());
                    }
                });
    }
}
