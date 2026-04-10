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
@Table(name = "complaints")
public class Complaint {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(nullable = false, length = 160)
  private String title;

  @Column(nullable = false, length = 80)
  private String category;

  @Column(nullable = false, columnDefinition = "TEXT")
  private String description;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private ComplaintStatus status;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 20)
  private ComplaintPriority priority;

  @Column(nullable = false, updatable = false)
  private Instant createdAt;

  @Column(nullable = false)
  private Instant updatedAt;

  @Column(nullable = false)
  private Instant slaDueAt;

  private Instant resolvedAt;

  private Instant closedAt;

  @Column(length = 500)
  private String resolutionProofPath;

  @Column(length = 120)
  private String resolutionProofMimeType;

  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "created_by_user_id", nullable = false)
  private User createdBy;

  @ManyToOne(fetch = FetchType.LAZY)
  @JoinColumn(name = "assigned_admin_user_id")
  private User assignedAdmin;

  private Instant assignedAt;

  @Column(nullable = false)
  private boolean escalationRequested = false;

  private Instant escalationRequestedAt;

  @Column(length = 800)
  private String escalationReason;

  protected Complaint() {}

  public Complaint(
      String title,
      String category,
      String description,
      ComplaintPriority priority,
      User createdBy,
      Instant createdAt,
      Instant slaDueAt
  ) {
    this.title = title;
    this.category = category;
    this.description = description;
    this.status = ComplaintStatus.NEW;
    this.priority = priority;
    this.createdBy = createdBy;
    this.createdAt = createdAt;
    this.updatedAt = createdAt;
    this.slaDueAt = slaDueAt;
  }

  public Long getId() {
    return id;
  }

  public String getTitle() {
    return title;
  }

  public void setTitle(String title) {
    this.title = title;
  }

  public String getCategory() {
    return category;
  }

  public void setCategory(String category) {
    this.category = category;
  }

  public String getDescription() {
    return description;
  }

  public void setDescription(String description) {
    this.description = description;
  }

  public ComplaintStatus getStatus() {
    return status;
  }

  public void setStatus(ComplaintStatus status) {
    this.status = status;
  }

  public ComplaintPriority getPriority() {
    return priority;
  }

  public void setPriority(ComplaintPriority priority) {
    this.priority = priority;
  }

  public Instant getCreatedAt() {
    return createdAt;
  }

  public Instant getUpdatedAt() {
    return updatedAt;
  }

  public void setUpdatedAt(Instant updatedAt) {
    this.updatedAt = updatedAt;
  }

  public Instant getSlaDueAt() {
    return slaDueAt;
  }

  public void setSlaDueAt(Instant slaDueAt) {
    this.slaDueAt = slaDueAt;
  }

  public Instant getResolvedAt() {
    return resolvedAt;
  }

  public void setResolvedAt(Instant resolvedAt) {
    this.resolvedAt = resolvedAt;
  }

  public Instant getClosedAt() {
    return closedAt;
  }

  public void setClosedAt(Instant closedAt) {
    this.closedAt = closedAt;
  }

  public String getResolutionProofPath() {
    return resolutionProofPath;
  }

  public void setResolutionProofPath(String resolutionProofPath) {
    this.resolutionProofPath = resolutionProofPath;
  }

  public String getResolutionProofMimeType() {
    return resolutionProofMimeType;
  }

  public void setResolutionProofMimeType(String resolutionProofMimeType) {
    this.resolutionProofMimeType = resolutionProofMimeType;
  }

  public User getCreatedBy() {
    return createdBy;
  }

  public User getAssignedAdmin() {
    return assignedAdmin;
  }

  public void setAssignedAdmin(User assignedAdmin) {
    this.assignedAdmin = assignedAdmin;
  }

  public Instant getAssignedAt() {
    return assignedAt;
  }

  public void setAssignedAt(Instant assignedAt) {
    this.assignedAt = assignedAt;
  }

  public boolean isEscalationRequested() {
    return escalationRequested;
  }

  public void setEscalationRequested(boolean escalationRequested) {
    this.escalationRequested = escalationRequested;
  }

  public Instant getEscalationRequestedAt() {
    return escalationRequestedAt;
  }

  public void setEscalationRequestedAt(Instant escalationRequestedAt) {
    this.escalationRequestedAt = escalationRequestedAt;
  }

  public String getEscalationReason() {
    return escalationReason;
  }

  public void setEscalationReason(String escalationReason) {
    this.escalationReason = escalationReason;
  }
}
