package com.mentor.platform;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Entry point. @SpringBootApplication turns on auto-configuration and scans
 * this package (and sub-packages) for controllers, services and repositories.
 */
@SpringBootApplication
@EnableScheduling // turns on @Scheduled methods (used to save editor code every 5 seconds)
public class PlatformApplication {

    public static void main(String[] args) {
        SpringApplication.run(PlatformApplication.class, args);
    }
}
