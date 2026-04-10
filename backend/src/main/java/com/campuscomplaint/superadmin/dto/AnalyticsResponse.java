package com.campuscomplaint.superadmin.dto;

import java.util.Map;
import java.util.List;

public record AnalyticsResponse(
    long totalComplaints,
    Map<String, Long> complaintsByCategory,
    long pendingCount,
    long resolvedCount,
    long overdueCount,
    double averageResolutionHours,
    long activeDomains,
    List<AdminPerformanceResponse> adminPerformance
) {}
