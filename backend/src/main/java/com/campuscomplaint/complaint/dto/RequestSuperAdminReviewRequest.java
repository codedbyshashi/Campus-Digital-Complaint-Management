package com.campuscomplaint.complaint.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RequestSuperAdminReviewRequest(
    @NotBlank @Size(max = 800) String reason
) {}
