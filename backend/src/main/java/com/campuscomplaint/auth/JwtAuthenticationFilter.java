package com.campuscomplaint.auth;

import com.campuscomplaint.config.AppProperties;
import com.campuscomplaint.user.UserPrincipal;
import com.campuscomplaint.user.UserPrincipalService;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Arrays;
import java.util.Optional;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {
  private final JwtService jwtService;
  private final UserPrincipalService principals;
  private final String cookieName;

  public JwtAuthenticationFilter(JwtService jwtService, UserPrincipalService principals, AppProperties props) {
    this.jwtService = jwtService;
    this.principals = principals;
    this.cookieName = props.security().jwt().cookieName();
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest request,
      HttpServletResponse response,
      FilterChain filterChain
  ) throws ServletException, IOException {
    if (SecurityContextHolder.getContext().getAuthentication() != null) {
      filterChain.doFilter(request, response);
      return;
    }

    Optional<String> token = readCookie(request, cookieName);
    if (token.isEmpty()) {
      filterChain.doFilter(request, response);
      return;
    }

    try {
      JwtService.ParsedToken parsed = jwtService.parse(token.get());
      principals.loadUserById(parsed.userId())
          .filter(UserPrincipal::isEnabled)
          .ifPresent(principal -> authenticate(request, principal));
    } catch (JwtException | IllegalArgumentException ignored) {
      // Invalid / expired token - treat as unauthenticated.
    }

    filterChain.doFilter(request, response);
  }

  private void authenticate(HttpServletRequest request, UserPrincipal principal) {
    UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
        principal,
        null,
        principal.getAuthorities()
    );
    auth.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
    SecurityContextHolder.getContext().setAuthentication(auth);
  }

  private Optional<String> readCookie(HttpServletRequest request, String name) {
    Cookie[] cookies = request.getCookies();
    if (cookies == null) return Optional.empty();
    return Arrays.stream(cookies)
        .filter(c -> name.equals(c.getName()))
        .findFirst()
        .map(Cookie::getValue)
        .filter(v -> !v.isBlank());
  }
}
