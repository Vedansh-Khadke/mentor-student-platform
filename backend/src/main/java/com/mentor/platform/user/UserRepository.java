package com.mentor.platform.user;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Spring Data writes the SQL for us. findByEmail becomes
 * "SELECT * FROM users WHERE email = ?" just from the method name.
 */
public interface UserRepository extends JpaRepository<User, UUID> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);
}
