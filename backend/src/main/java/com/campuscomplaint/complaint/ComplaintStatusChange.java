package com.campuscomplaint.complaint;

import com.campuscomplaint.user.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "complaint_status_changes")
public class ComplaintStatusChange {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "complaint_id", nullable = false)
  private Complaint complaint;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "changed_by_user_id", nullable = false)
  private User changedBy;

  @Enumerated(EnumType.STRING)
  @Column(length = 20)
  private ComplaintStatus previousStatus;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private ComplaintStatus newStatus;

  @Column(columnDefinition = "TEXT")
  private String remarks;

  @Column(length = 500)
  private String proofPath;

  @Column(length = 120)
  private String proofMimeType;

  @Column(nullable = false, updatable = false)
  private Instant changedAt = Instant.now();

  protected ComplaintStatusChange() {}

  public ComplaintStatusChange(
      Complaint complaint,
      User changedBy,
      ComplaintStatus previousStatus,
      ComplaintStatus newStatus,
      String remarks,
      String proofPath,
      String proofMimeType
  ) {
    this.complaint = complaint;
    this.changedBy = changedBy;
    this.previousStatus = previousStatus;
    this.newStatus = newStatus;
    this.remarks = remarks;
    this.proofPath = proofPath;
    this.proofMimeType = proofMimeType;
  }

  public Long getId() {
    return id;
  }

  public ComplaintStatus getPreviousStatus() {
    return previousStatus;
  }

  public ComplaintStatus getNewStatus() {
    return newStatus;
  }

  public String getRemarks() {
    return remarks;
  }

  public String getProofPath() {
    return proofPath;
  }

  public String getProofMimeType() {
    return proofMimeType;
  }

  public Instant getChangedAt() {
    return changedAt;
  }

  public User getChangedBy() {
    return changedBy;
  }
}

