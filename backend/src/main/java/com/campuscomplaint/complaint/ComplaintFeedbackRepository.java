package com.campuscomplaint.complaint;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ComplaintFeedbackRepository extends JpaRepository<ComplaintFeedback, Long> {
  Optional<ComplaintFeedback> findByComplaintId(long complaintId);
}
