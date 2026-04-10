package com.campuscomplaint.superadmin.dto;

public record AdminPerformanceResponse(
    Long adminId,
    String adminName,
    String adminEmail,
    String department,
    long assignedCount,
    long resolvedCount,
    long overdueCount,
    double averageResolutionHours
) {}
