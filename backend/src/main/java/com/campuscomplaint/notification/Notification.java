package com.campuscomplaint.notification;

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
@Table(name = "notifications")
public class Notification {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "recipient_user_id", nullable = false)
  private User recipient;

  @Column(nullable = false, columnDefinition = "TEXT")
  private String message;

  private Long complaintId;

  @Column(nullable = false, updatable = false)
  private Instant createdAt = Instant.now();

  private Instant readAt;

  protected Notification() {}

  public Notification(User recipient, String message, Long complaintId) {
    this.recipient = recipient;
    this.message = message;
    this.complaintId = complaintId;
  }

  public Long getId() {
    return id;
  }

  public User getRecipient() {
    return recipient;
  }

  public String getMessage() {
    return message;
  }

  public Long getComplaintId() {
    return complaintId;
  }

  public Instant getCreatedAt() {
    return createdAt;
  }

  public Instant getReadAt() {
    return readAt;
  }

  public boolean isRead() {
    return readAt != null;
  }

  public void markRead() {
    if (readAt == null) {
      readAt = Instant.now();
    }
  }
}

