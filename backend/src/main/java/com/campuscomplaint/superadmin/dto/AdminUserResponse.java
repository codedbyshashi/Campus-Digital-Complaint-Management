package com.campuscomplaint.superadmin.dto;

import com.campuscomplaint.user.User;
import java.time.Instant;

public record AdminUserResponse(
    Long id,
    String email,
    String fullName,
    String department,
    boolean enabled,
    Instant createdAt
) {
  public static AdminUserResponse fromUser(User user) {
    return new AdminUserResponse(
        user.getId(),
        user.getEmail(),
        user.getFullName(),
        user.getDepartment(),
        user.isEnabled(),
        user.getCreatedAt()
    );
  }
}
