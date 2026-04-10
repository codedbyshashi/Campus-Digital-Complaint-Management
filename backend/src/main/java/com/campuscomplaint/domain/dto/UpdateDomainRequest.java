package com.campuscomplaint.domain.dto;

import jakarta.validation.constraints.Size;

public record UpdateDomainRequest(
    @Size(max = 255) String description,
    Boolean active
) {}
