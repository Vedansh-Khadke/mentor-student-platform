package com.mentor.platform.session;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface SessionRepository extends JpaRepository<Session, UUID> {

    // Spring Data reads the method name: WHERE mentor.id = ? OR student.id = ? ORDER BY created_at DESC
    List<Session> findByMentorIdOrStudentIdOrderByCreatedAtDesc(UUID mentorId, UUID studentId);
}
