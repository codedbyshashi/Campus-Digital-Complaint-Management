package com.campuscomplaint.user;

import com.campuscomplaint.domain.DomainService;
import java.util.Locale;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserService {
  private final UserRepository users;
  private final PasswordEncoder passwordEncoder;
  private final DomainService domainService;

  public UserService(UserRepository users, PasswordEncoder passwordEncoder, DomainService domainService) {
    this.users = users;
    this.passwordEncoder = passwordEncoder;
    this.domainService = domainService;
  }

  @Transactional
  public User registerStudent(String email, String fullName, String rawPassword) {
    String normalizedEmail = normalizeEmail(email);
    if (users.findByEmailIgnoreCase(normalizedEmail).isPresent()) {
      throw new IllegalArgumentException("Email already registered");
    }
    String passwordHash = passwordEncoder.encode(rawPassword);
    return users.save(new User(normalizedEmail, fullName, null, passwordHash, UserRole.STUDENT));
  }

  @Transactional
  public User createAdmin(String email, String fullName, String rawPassword, UserRole role, String department) {
    if (role != UserRole.ADMIN && role != UserRole.SUPER_ADMIN) {
      throw new IllegalArgumentException("Invalid role for admin creation");
    }
    String normalizedEmail = normalizeEmail(email);
    if (users.findByEmailIgnoreCase(normalizedEmail).isPresent()) {
      throw new IllegalArgumentException("Email already registered");
    }
    String passwordHash = passwordEncoder.encode(rawPassword);
    String normalizedDepartment = role == UserRole.ADMIN ? normalizeDepartment(department) : null;
    return users.save(new User(normalizedEmail, fullName, normalizedDepartment, passwordHash, role));
  }

  private String normalizeEmail(String email) {
    return email.trim().toLowerCase(Locale.ROOT);
  }

  private String normalizeDepartment(String department) {
    String d = department == null ? "" : department.trim();
    if (d.isBlank()) {
      throw new IllegalArgumentException("Department is required for ADMIN accounts");
    }
    return domainService.requireActiveDomain(d);
  }
}
