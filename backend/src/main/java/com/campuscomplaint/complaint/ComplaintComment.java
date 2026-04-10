package com.campuscomplaint.complaint;

import com.campuscomplaint.user.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "complaint_comments")
public class ComplaintComment {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "complaint_id", nullable = false)
  private Complaint complaint;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "author_user_id", nullable = false)
  private User author;

  @Column(columnDefinition = "TEXT")
  private String message;

  @Column(length = 500)
  private String attachmentPath;

  @Column(length = 120)
  private String attachmentMimeType;

  @Column(length = 255)
  private String attachmentOriginalName;

  @Column(nullable = false, updatable = false)
  private Instant createdAt = Instant.now();

  protected ComplaintComment() {}

  public ComplaintComment(
      Complaint complaint,
      User author,
      String message,
      String attachmentPath,
      String attachmentMimeType,
      String attachmentOriginalName
  ) {
    this.complaint = complaint;
    this.author = author;
    this.message = message;
    this.attachmentPath = attachmentPath;
    this.attachmentMimeType = attachmentMimeType;
    this.attachmentOriginalName = attachmentOriginalName;
  }

  public Long getId() {
    return id;
  }

  public Complaint getComplaint() {
    return complaint;
  }

  public User getAuthor() {
    return author;
  }

  public String getMessage() {
    return message;
  }

  public String getAttachmentPath() {
    return attachmentPath;
  }

  public String getAttachmentMimeType() {
    return attachmentMimeType;
  }

  public String getAttachmentOriginalName() {
    return attachmentOriginalName;
  }

  public Instant getCreatedAt() {
    return createdAt;
  }
}
