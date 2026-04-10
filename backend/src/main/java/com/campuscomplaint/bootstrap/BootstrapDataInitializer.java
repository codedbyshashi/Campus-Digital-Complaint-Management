package com.campuscomplaint.bootstrap;

import com.campuscomplaint.config.AppProperties;
import com.campuscomplaint.user.UserRepository;
import com.campuscomplaint.user.UserRole;
import com.campuscomplaint.user.UserService;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

@Component
public class BootstrapDataInitializer implements CommandLineRunner {
  private final AppProperties props;
  private final UserRepository users;
  private final UserService userService;

  public BootstrapDataInitializer(AppProperties props, UserRepository users, UserService userService) {
    this.props = props;
    this.users = users;
    this.userService = userService;
  }

  @Override
  public void run(String... args) {
    AppProperties.Bootstrap.SuperAdmin sa = props.bootstrap() == null ? null : props.bootstrap().superAdmin();
    if (sa == null || sa.email() == null || sa.email().isBlank()) {
      return;
    }

    users.findByEmailIgnoreCase(sa.email()).ifPresentOrElse(
        existing -> {},
        () -> userService.createAdmin(sa.email(), defaultName(sa.fullName()), sa.password(), UserRole.SUPER_ADMIN, null)
    );
  }

  private String defaultName(String name) {
    if (name == null || name.isBlank()) return "Super Admin";
    return name;
  }
}
