package com.campuscomplaint.complaint;

import java.time.Instant;
import java.util.Set;
import org.springframework.data.jpa.domain.Specification;

public final class ComplaintSpecifications {
  private ComplaintSpecifications() {}

  public static Specification<Complaint> hasStatus(ComplaintStatus status) {
    return (root, query, cb) -> cb.equal(root.get("status"), status);
  }

  public static Specification<Complaint> hasCategory(String category) {
    return (root, query, cb) -> cb.equal(cb.lower(root.get("category")), category.toLowerCase());
  }

  public static Specification<Complaint> hasPriority(ComplaintPriority priority) {
    return (root, query, cb) -> cb.equal(root.get("priority"), priority);
  }

  public static Specification<Complaint> isOverdue(Instant now) {
    Set<ComplaintStatus> done = Set.of(ComplaintStatus.RESOLVED, ComplaintStatus.CLOSED);
    return (root, query, cb) -> cb.and(
        cb.lessThan(root.get("slaDueAt"), now),
        cb.not(root.get("status").in(done))
    );
  }
}

