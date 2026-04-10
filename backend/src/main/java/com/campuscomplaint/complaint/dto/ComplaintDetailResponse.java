package com.campuscomplaint.complaint.dto;

import com.campuscomplaint.complaint.ComplaintPriority;
import com.campuscomplaint.complaint.ComplaintStatus;
import java.time.Instant;
import java.util.List;

public record ComplaintDetailResponse(
    Long id,
    String createdByEmail,
    String createdByName,
    Long assignedAdminId,
    String assignedAdminEmail,
    String assignedAdminName,
    String title,
    String category,
    String description,
    ComplaintStatus status,
    ComplaintPriority priority,
    Instant createdAt,
    Instant updatedAt,
    Instant slaDueAt,
    boolean overdue,
    boolean proofAvailable,
    boolean escalationRequested,
    Instant escalationRequestedAt,
    String escalationReason,
    List<ComplaintStatusChangeResponse> history,
    List<ComplaintCommentResponse> comments,
    ComplaintFeedbackResponse feedback
) {}
