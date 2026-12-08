package com.mentor.platform.realtime;

import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface CodeSnapshotRepository extends JpaRepository<CodeSnapshot, UUID> {
}
