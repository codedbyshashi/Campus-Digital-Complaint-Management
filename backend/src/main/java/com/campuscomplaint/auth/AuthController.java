package com.campuscomplaint.auth;

import com.campuscomplaint.auth.dto.AuthResponse;
import com.campuscomplaint.auth.dto.AuthUserResponse;
import com.campuscomplaint.auth.dto.LoginRequest;
import com.campuscomplaint.auth.dto.RegisterRequest;
import com.campuscomplaint.user.User;
import com.campuscomplaint.user.UserPrincipal;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
  private final AuthService authService;

  public AuthController(AuthService authService) {
    this.authService = authService;
  }

  @PostMapping("/register")
  public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest req) {
    User user = authService.registerStudent(req.email(), req.fullName(), req.password());
    ResponseCookie cookie = authService.createAccessCookie(user);
    return ResponseEntity.ok()
        .header(HttpHeaders.SET_COOKIE, cookie.toString())
        .body(new AuthResponse(AuthUserResponse.fromUser(user)));
  }

  @PostMapping("/login")
  public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest req) {
    User user = authService.authenticate(req.email(), req.password());
    ResponseCookie cookie = authService.createAccessCookie(user);
    return ResponseEntity.ok()
        .header(HttpHeaders.SET_COOKIE, cookie.toString())
        .body(new AuthResponse(AuthUserResponse.fromUser(user)));
  }

  @PostMapping("/logout")
  public ResponseEntity<Void> logout() {
    ResponseCookie cookie = authService.clearAccessCookie();
    return ResponseEntity.noContent()
        .header(HttpHeaders.SET_COOKIE, cookie.toString())
        .build();
  }

  @GetMapping("/me")
  public ResponseEntity<AuthUserResponse> me(@AuthenticationPrincipal UserPrincipal principal) {
    if (principal == null) {
      return ResponseEntity.status(401).build();
    }
    AuthUserResponse me = new AuthUserResponse(
        principal.getId(),
        principal.getUsername(),
        principal.getFullName(),
        principal.getRole(),
        principal.getDepartment()
    );
    return ResponseEntity.ok(me);
  }
}
