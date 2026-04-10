package com.campuscomplaint.complaint.dto;

import com.campuscomplaint.complaint.ComplaintPriority;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CreateComplaintRequest(
    @NotBlank @Size(max = 160) String title,
    @NotBlank @Size(max = 80) String category,
    @NotBlank @Size(max = 5000) String description,
    ComplaintPriority priority
) {}
