package com.campuscomplaint.domain.dto;

import com.campuscomplaint.domain.Domain;
import java.time.Instant;

public record DomainResponse(
    Long id,
    String name,
    String description,
    boolean active,
    Instant createdAt
) {
  public static DomainResponse fromDomain(Domain domain) {
    return new DomainResponse(
        domain.getId(),
        domain.getName(),
        domain.getDescription(),
        domain.isActive(),
        domain.getCreatedAt()
    );
  }
}
