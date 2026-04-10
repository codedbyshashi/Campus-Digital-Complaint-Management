package com.campuscomplaint.complaint;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ComplaintStatusChangeRepository extends JpaRepository<ComplaintStatusChange, Long> {
  List<ComplaintStatusChange> findByComplaintIdOrderByChangedAtAsc(long complaintId);

  long countByChangedById(long changedByUserId);
}
