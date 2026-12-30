package com.mentor.platform.common;

import java.sql.Connection;
import java.util.Map;

import javax.sql.DataSource;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Two checks:
 *  - GET /api/health    the server is up. Render and KeepAwakeJob call this all day, so it must
 *                       not use the database: that would keep Neon awake and use up its free hours.
 *  - GET /api/health/db the server is up AND it can reach the database. The home page calls this.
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
        return Map.of("status", "UP");
    }

    @GetMapping("/api/health/db")
    public Map<String, Object> healthWithDatabase() {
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
