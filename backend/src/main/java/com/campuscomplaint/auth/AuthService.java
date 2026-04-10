package com.campuscomplaint.auth;

import com.campuscomplaint.config.AppProperties;
import com.campuscomplaint.user.User;
import com.campuscomplaint.user.UserRepository;
import com.campuscomplaint.user.UserService;
import java.time.Duration;
import org.springframework.http.ResponseCookie;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.DisabledException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
public class AuthService {
  private final UserRepository users;
  private final UserService userService;
  private final PasswordEncoder passwordEncoder;
  private final JwtService jwtService;
  private final String cookieName;
  private final boolean cookieSecure;
  private final Duration cookieMaxAge;

  public AuthService(
      UserRepository users,
      UserService userService,
      PasswordEncoder passwordEncoder,
      JwtService jwtService,
      AppProperties props
  ) {
    this.users = users;
    this.userService = userService;
    this.passwordEncoder = passwordEncoder;
    this.jwtService = jwtService;
    this.cookieName = props.security().jwt().cookieName();
    this.cookieSecure = props.security().jwt().cookieSecure();
    this.cookieMaxAge = Duration.ofMinutes(props.security().jwt().accessTokenMinutes());
  }

  public User registerStudent(String email, String fullName, String rawPassword) {
    return userService.registerStudent(email, fullName, rawPassword);
  }

  public User authenticate(String email, String rawPassword) {
    User user = users.findByEmailIgnoreCase(email)
        .orElseThrow(() -> new BadCredentialsException("Invalid email or password"));

    if (!user.isEnabled()) {
      throw new DisabledException("Account disabled");
    }

    if (!passwordEncoder.matches(rawPassword, user.getPasswordHash())) {
      throw new BadCredentialsException("Invalid email or password");
    }

    return user;
  }

  public ResponseCookie createAccessCookie(User user) {
    String token = jwtService.createAccessToken(user);
    return ResponseCookie.from(cookieName, token)
        .httpOnly(true)
        .secure(cookieSecure)
        .path("/")
        .sameSite("Lax")
        .maxAge(cookieMaxAge)
        .build();
  }

  public ResponseCookie clearAccessCookie() {
    return ResponseCookie.from(cookieName, "")
        .httpOnly(true)
        .secure(cookieSecure)
        .path("/")
        .sameSite("Lax")
        .maxAge(Duration.ZERO)
        .build();
  }
}
