package com.campuscomplaint.complaint.dto;

import com.campuscomplaint.complaint.ComplaintComment;
import com.campuscomplaint.user.UserRole;
import java.time.Instant;

public record ComplaintCommentResponse(
    Long id,
    String authorEmail,
    String authorName,
    UserRole authorRole,
    String message,
    boolean attachmentAvailable,
    String attachmentOriginalName,
    Instant createdAt
) {
  public static ComplaintCommentResponse fromComment(ComplaintComment comment) {
    return new ComplaintCommentResponse(
        comment.getId(),
        comment.getAuthor().getEmail(),
        comment.getAuthor().getFullName(),
        comment.getAuthor().getRole(),
        comment.getMessage(),
        comment.getAttachmentPath() != null,
        comment.getAttachmentOriginalName(),
        comment.getCreatedAt()
    );
  }
}
