package com.campuscomplaint.domain.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateDomainRequest(
    @NotBlank @Size(max = 80) String name,
    @Size(max = 255) String description
) {}
