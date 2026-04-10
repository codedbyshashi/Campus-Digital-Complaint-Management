package com.campuscomplaint.complaint.dto;

import com.campuscomplaint.complaint.ComplaintStatus;
import com.campuscomplaint.user.UserRole;
import java.time.Instant;

public record ComplaintStatusChangeResponse(
    Long id,
    ComplaintStatus previousStatus,
    ComplaintStatus newStatus,
    String changedByEmail,
    String changedByName,
    UserRole changedByRole,
    String remarks,
    boolean proofProvided,
    Instant changedAt
) {}

