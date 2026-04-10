package com.campuscomplaint.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app")
public record AppProperties(
    Security security,
    Sla sla,
    Storage storage,
    Cors cors,
    Bootstrap bootstrap,
    Notifications notifications
) {
  public record Security(Jwt jwt) {
    public record Jwt(
        String secret,
        String issuer,
        long accessTokenMinutes,
        String cookieName,
        boolean cookieSecure
    ) {}
  }

  public record Sla(long hours) {}

  public record Storage(String uploadDir) {}

  public record Cors(String allowedOrigins) {}

  public record Bootstrap(SuperAdmin superAdmin) {
    public record SuperAdmin(String email, String password, String fullName) {}
  }

  public record Notifications(Email email, String frontendBaseUrl) {
    public record Email(boolean enabled, String from) {}
  }
}
