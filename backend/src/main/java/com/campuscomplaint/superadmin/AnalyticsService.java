package com.campuscomplaint.superadmin;

import com.campuscomplaint.complaint.ComplaintRepository;
import com.campuscomplaint.complaint.ComplaintStatus;
import com.campuscomplaint.domain.DomainRepository;
import com.campuscomplaint.superadmin.dto.AdminPerformanceResponse;
import com.campuscomplaint.superadmin.dto.AnalyticsResponse;
import com.campuscomplaint.user.User;
import com.campuscomplaint.user.UserRepository;
import com.campuscomplaint.user.UserRole;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AnalyticsService {
  private final ComplaintRepository complaints;
  private final DomainRepository domains;
  private final UserRepository users;

  public AnalyticsService(ComplaintRepository complaints, DomainRepository domains, UserRepository users) {
    this.complaints = complaints;
    this.domains = domains;
    this.users = users;
  }

  @Transactional(readOnly = true)
  public AnalyticsResponse getAnalytics() {
    long total = complaints.count();
    Map<String, Long> byCategory = complaints.countByCategory().stream()
        .collect(Collectors.toMap(ComplaintRepository.CategoryCount::getCategory, ComplaintRepository.CategoryCount::getCount));

    Set<ComplaintStatus> pending = Set.of(ComplaintStatus.NEW, ComplaintStatus.IN_PROGRESS, ComplaintStatus.ON_HOLD);
    Set<ComplaintStatus> resolved = Set.of(ComplaintStatus.RESOLVED, ComplaintStatus.CLOSED);

    long pendingCount = complaints.countByStatusIn(pending);
    long resolvedCount = complaints.countByStatusIn(resolved);
    long overdueCount = complaints.countOverdue(Instant.now(), resolved);

    double avgHours = computeAverageResolutionHours();
    long activeDomains = domains.findByActiveTrueOrderByNameAsc().size();
    List<AdminPerformanceResponse> adminPerformance = users.findByRoleOrderByCreatedAtDesc(UserRole.ADMIN).stream()
        .map(admin -> toAdminPerformance(admin, resolved))
        .toList();

    return new AnalyticsResponse(total, byCategory, pendingCount, resolvedCount, overdueCount, avgHours, activeDomains, adminPerformance);
  }

  private double computeAverageResolutionHours() {
    var times = complaints.resolutionTimes();
    if (times.isEmpty()) return 0.0;

    double avgSeconds = times.stream()
        .filter(t -> t.getFinishedAt() != null)
        .mapToLong(t -> Duration.between(t.getCreatedAt(), t.getFinishedAt()).toSeconds())
        .average()
        .orElse(0.0);

    return avgSeconds / 3600.0;
  }

  private AdminPerformanceResponse toAdminPerformance(User admin, Set<ComplaintStatus> resolved) {
    long assignedCount = complaints.countByAssignedAdminId(admin.getId());
    long resolvedCount = complaints.countByAssignedAdminIdAndStatusIn(admin.getId(), resolved);
    long overdueCount = complaints.countOverdueByAssignedAdmin(admin.getId(), Instant.now(), resolved);
    double avgHours = computeAverageResolutionHours(admin.getId());

    return new AdminPerformanceResponse(
        admin.getId(),
        admin.getFullName(),
        admin.getEmail(),
        admin.getDepartment(),
        assignedCount,
        resolvedCount,
        overdueCount,
        avgHours
    );
  }

  private double computeAverageResolutionHours(long adminId) {
    var times = complaints.resolutionTimesByAssignedAdmin(adminId);
    if (times.isEmpty()) return 0.0;

    double avgSeconds = times.stream()
        .filter(t -> t.getFinishedAt() != null)
        .mapToLong(t -> Duration.between(t.getCreatedAt(), t.getFinishedAt()).toSeconds())
        .average()
        .orElse(0.0);

    return avgSeconds / 3600.0;
  }
}
