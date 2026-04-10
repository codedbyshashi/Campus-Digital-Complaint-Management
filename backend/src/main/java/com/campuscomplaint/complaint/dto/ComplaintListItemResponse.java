package com.campuscomplaint.complaint.dto;

import com.campuscomplaint.complaint.ComplaintPriority;
import com.campuscomplaint.complaint.ComplaintStatus;
import java.time.Instant;

public record ComplaintListItemResponse(
    Long id,
    String createdByEmail,
    String createdByName,
    Long assignedAdminId,
    String assignedAdminEmail,
    String assignedAdminName,
    String title,
    String category,
    ComplaintStatus status,
    ComplaintPriority priority,
    Instant createdAt,
    Instant updatedAt,
    Instant slaDueAt,
    boolean overdue,
    boolean proofAvailable,
    boolean escalationRequested
) {}
