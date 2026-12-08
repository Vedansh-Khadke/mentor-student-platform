package com.mentor.platform.common;

import java.sql.Connection;
import java.util.Map;

import javax.sql.DataSource;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * GET /api/health tells us two things: the server is up, and it can reach the database.
 * It is the "Day 1 deliverable" check: backend running + DB connected.
 */
@RestController
public class HealthController {

    private final DataSource dataSource;

    // Constructor injection: Spring passes in the DataSource it built from application.properties.
    public HealthController(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    @GetMapping("/api/health")
    public Map<String, Object> health() {
        boolean dbUp;
        String dbName;
        try (Connection connection = dataSource.getConnection()) {
            dbUp = connection.isValid(2);
            dbName = connection.getMetaData().getDatabaseProductName();
        } catch (Exception e) {
            dbUp = false;
            dbName = "unreachable";
        }
        return Map.of("status", "UP", "database", dbUp ? "UP" : "DOWN", "databaseType", dbName);
    }
}
