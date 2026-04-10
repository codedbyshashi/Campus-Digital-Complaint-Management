package com.campuscomplaint.complaint;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ComplaintCommentRepository extends JpaRepository<ComplaintComment, Long> {
  List<ComplaintComment> findByComplaintIdOrderByCreatedAtAsc(long complaintId);

  Optional<ComplaintComment> findByIdAndComplaintId(long id, long complaintId);

  long countByAuthorId(long authorUserId);
}
