package com.campuscomplaint.complaint.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

public record SubmitFeedbackRequest(
    @Min(1) @Max(5) int rating,
    @Size(max = 800) String comment
) {}
