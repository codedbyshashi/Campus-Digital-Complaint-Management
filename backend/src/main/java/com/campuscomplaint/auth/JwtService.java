package com.campuscomplaint.auth;

import com.campuscomplaint.config.AppProperties;
import com.campuscomplaint.user.User;
import com.campuscomplaint.user.UserRole;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jws;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.security.Keys;
import java.nio.charset.StandardCharsets;
import java.security.Key;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import org.springframework.stereotype.Service;

@Service
public class JwtService {
  public static final String ROLE_CLAIM = "role";

  private final Key key;
  private final String issuer;
  private final Duration accessTokenDuration;

  public JwtService(AppProperties props) {
    String secret = props.security().jwt().secret();
    if (secret == null || secret.length() < 32) {
      throw new IllegalStateException("JWT secret must be at least 32 characters");
    }
    this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    this.issuer = props.security().jwt().issuer();
    this.accessTokenDuration = Duration.ofMinutes(props.security().jwt().accessTokenMinutes());
  }

  public String createAccessToken(User user) {
    Instant now = Instant.now();
    Instant exp = now.plus(accessTokenDuration);

    return Jwts.builder()
        .setIssuer(issuer)
        .setSubject(String.valueOf(user.getId()))
        .setIssuedAt(Date.from(now))
        .setExpiration(Date.from(exp))
        .claim(ROLE_CLAIM, user.getRole().name())
        .claim("email", user.getEmail())
        .signWith(key, SignatureAlgorithm.HS256)
        .compact();
  }

  public ParsedToken parse(String token) {
    Jws<Claims> jws = Jwts.parserBuilder()
        .setSigningKey(key)
        .requireIssuer(issuer)
        .build()
        .parseClaimsJws(token);

    Claims claims = jws.getBody();
    long userId = Long.parseLong(claims.getSubject());
    UserRole role = UserRole.valueOf(String.valueOf(claims.get(ROLE_CLAIM)));
    return new ParsedToken(userId, role);
  }

  public record ParsedToken(long userId, UserRole role) {}
}

