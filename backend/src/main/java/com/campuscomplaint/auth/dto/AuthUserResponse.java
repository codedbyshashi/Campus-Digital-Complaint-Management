package com.campuscomplaint.auth.dto;

import com.campuscomplaint.user.User;
import com.campuscomplaint.user.UserRole;

public record AuthUserResponse(
    Long id,
    String email,
    String fullName,
    UserRole role,
    String department
) {
  public static AuthUserResponse fromUser(User user) {
    return new AuthUserResponse(user.getId(), user.getEmail(), user.getFullName(), user.getRole(), user.getDepartment());
  }
}
