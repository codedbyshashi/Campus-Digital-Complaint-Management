package com.campuscomplaint.notification.dto;

import java.time.Instant;

public record NotificationResponse(
    Long id,
    String message,
    Long complaintId,
    Instant createdAt,
    boolean read
) {}

