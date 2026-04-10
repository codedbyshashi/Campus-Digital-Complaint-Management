package com.campuscomplaint.user;

import java.util.Collection;
import java.util.List;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

public class UserPrincipal implements UserDetails {
  private final Long id;
  private final String email;
  private final String fullName;
  private final String department;
  private final String passwordHash;
  private final UserRole role;
  private final boolean enabled;

  public UserPrincipal(Long id, String email, String fullName, String department, String passwordHash, UserRole role, boolean enabled) {
    this.id = id;
    this.email = email;
    this.fullName = fullName;
    this.department = department;
    this.passwordHash = passwordHash;
    this.role = role;
    this.enabled = enabled;
  }

  public static UserPrincipal fromUser(User user) {
    return new UserPrincipal(
        user.getId(),
        user.getEmail(),
        user.getFullName(),
        user.getDepartment(),
        user.getPasswordHash(),
        user.getRole(),
        user.isEnabled()
    );
  }

  public Long getId() {
    return id;
  }

  public String getFullName() {
    return fullName;
  }

  public String getDepartment() {
    return department;
  }

  public UserRole getRole() {
    return role;
  }

  @Override
  public Collection<? extends GrantedAuthority> getAuthorities() {
    return List.of(new SimpleGrantedAuthority("ROLE_" + role.name()));
  }

  @Override
  public String getPassword() {
    return passwordHash;
  }

  @Override
  public String getUsername() {
    return email;
  }

  @Override
  public boolean isAccountNonExpired() {
    return true;
  }

  @Override
  public boolean isAccountNonLocked() {
    return true;
  }

  @Override
  public boolean isCredentialsNonExpired() {
    return true;
  }

  @Override
  public boolean isEnabled() {
    return enabled;
  }
}
