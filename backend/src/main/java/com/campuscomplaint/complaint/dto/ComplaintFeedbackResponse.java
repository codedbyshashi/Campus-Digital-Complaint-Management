package com.campuscomplaint.complaint.dto;

import com.campuscomplaint.complaint.ComplaintFeedback;
import java.time.Instant;

public record ComplaintFeedbackResponse(
    int rating,
    String comment,
    String studentName,
    Instant submittedAt
) {
  public static ComplaintFeedbackResponse fromFeedback(ComplaintFeedback feedback) {
    return new ComplaintFeedbackResponse(
        feedback.getRating(),
        feedback.getComment(),
        feedback.getStudent().getFullName(),
        feedback.getUpdatedAt()
    );
  }
}
