package com.campuscomplaint.complaint;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ComplaintRepository extends JpaRepository<Complaint, Long>, JpaSpecificationExecutor<Complaint> {
  List<Complaint> findByCreatedByIdOrderByCreatedAtDesc(long userId);

  boolean existsByCategoryIgnoreCase(String category);

  long countByStatusIn(Collection<ComplaintStatus> statuses);

  long countByAssignedAdminId(long adminId);

  long countByAssignedAdminIdAndStatusIn(long adminId, Collection<ComplaintStatus> statuses);

  @Query("select count(c) from Complaint c where c.assignedAdmin.id = :adminId and c.slaDueAt < :now and c.status not in :doneStatuses")
  long countOverdueByAssignedAdmin(@Param("adminId") long adminId, @Param("now") Instant now, @Param("doneStatuses") Collection<ComplaintStatus> doneStatuses);

  List<Complaint> findByAssignedAdminId(long adminId);

  @Query("select count(c) from Complaint c where c.slaDueAt < :now and c.status not in :doneStatuses")
  long countOverdue(@Param("now") Instant now, @Param("doneStatuses") Collection<ComplaintStatus> doneStatuses);

  @Query("select c.category as category, count(c) as count from Complaint c group by c.category")
  List<CategoryCount> countByCategory();

  @Query("""
      select c.createdAt as createdAt, coalesce(c.closedAt, c.resolvedAt) as finishedAt
      from Complaint c
      where c.resolvedAt is not null or c.closedAt is not null
      """)
  List<ResolutionTime> resolutionTimes();

  @Query("""
      select c.createdAt as createdAt, coalesce(c.closedAt, c.resolvedAt) as finishedAt
      from Complaint c
      where c.assignedAdmin.id = :adminId and (c.resolvedAt is not null or c.closedAt is not null)
      """)
  List<ResolutionTime> resolutionTimesByAssignedAdmin(@Param("adminId") long adminId);

  interface CategoryCount {
    String getCategory();

    long getCount();
  }

  interface ResolutionTime {
    Instant getCreatedAt();

    Instant getFinishedAt();
  }
}
