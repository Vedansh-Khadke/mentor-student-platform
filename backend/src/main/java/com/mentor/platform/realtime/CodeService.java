package com.mentor.platform.realtime;

import java.time.Instant;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import com.mentor.platform.realtime.dto.CodeUpdate;

/**
 * Keeps the latest code of each session.
 *
 * Typing sends many updates per second. Writing each one to the database would be slow,
 * so we keep the latest version in memory (instant) and save changed sessions to the
 * database every 5 seconds. This pattern is called a "write-behind cache".
 */
@Service
public class CodeService {

    public static final String DEFAULT_LANGUAGE = "java";
    public static final String DEFAULT_CODE = """
            public class Main {
                public static void main(String[] args) {
                    System.out.println("Hello, mentor!");
                }
            }
            """;

    private final CodeSnapshotRepository snapshots;
    private final Map<UUID, CodeUpdate> latest = new ConcurrentHashMap<>();
    private final Set<UUID> dirty = ConcurrentHashMap.newKeySet();

    public CodeService(CodeSnapshotRepository snapshots) {
        this.snapshots = snapshots;
    }

    /** Last write wins: whatever arrives last becomes the session's code. */
    public void update(UUID sessionId, CodeUpdate update) {
        latest.put(sessionId, update);
        dirty.add(sessionId);
    }

    public CodeUpdate current(UUID sessionId) {
        CodeUpdate inMemory = latest.get(sessionId);
        if (inMemory != null) {
            return inMemory;
        }
        return snapshots.findById(sessionId)
                .map(s -> new CodeUpdate(s.getCode(), s.getLanguage(), null))
                .orElse(new CodeUpdate(DEFAULT_CODE, DEFAULT_LANGUAGE, null));
    }

    @Scheduled(fixedDelay = 5000)
    public void flushToDatabase() {
        for (UUID sessionId : Set.copyOf(dirty)) {
            dirty.remove(sessionId);
            CodeUpdate u = latest.get(sessionId);
            if (u != null) {
                snapshots.save(new CodeSnapshot(sessionId, u.code(), u.language(), Instant.now()));
            }
        }
    }

    /** Called when a session ends: save right away and free the memory. */
    public void flushAndForget(UUID sessionId) {
        CodeUpdate u = latest.remove(sessionId);
        dirty.remove(sessionId);
        if (u != null) {
            snapshots.save(new CodeSnapshot(sessionId, u.code(), u.language(), Instant.now()));
        }
    }
}
