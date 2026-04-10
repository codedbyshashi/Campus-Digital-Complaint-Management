package com.campuscomplaint.complaint;

import com.campuscomplaint.complaint.dto.ComplaintCommentResponse;
import com.campuscomplaint.complaint.dto.ComplaintDetailResponse;
import com.campuscomplaint.complaint.dto.ComplaintFeedbackResponse;
import com.campuscomplaint.complaint.dto.ComplaintListItemResponse;
import com.campuscomplaint.complaint.dto.ComplaintStatusChangeResponse;
import com.campuscomplaint.complaint.dto.CreateComplaintRequest;
import com.campuscomplaint.complaint.dto.RequestSuperAdminReviewRequest;
import com.campuscomplaint.complaint.dto.SubmitFeedbackRequest;
import com.campuscomplaint.common.NotFoundException;
import com.campuscomplaint.config.AppProperties;
import com.campuscomplaint.domain.DomainService;
import com.campuscomplaint.notification.NotificationService;
import com.campuscomplaint.storage.FileStorageService;
import com.campuscomplaint.storage.StoredFile;
import com.campuscomplaint.user.User;
import com.campuscomplaint.user.UserRepository;
import com.campuscomplaint.user.UserRole;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.core.io.Resource;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class ComplaintService {
  private static final Map<ComplaintStatus, Set<ComplaintStatus>> ALLOWED_TRANSITIONS = Map.of(
      ComplaintStatus.NEW, Set.of(ComplaintStatus.IN_PROGRESS, ComplaintStatus.ON_HOLD),
      ComplaintStatus.IN_PROGRESS, Set.of(ComplaintStatus.ON_HOLD, ComplaintStatus.RESOLVED),
      ComplaintStatus.ON_HOLD, Set.of(ComplaintStatus.IN_PROGRESS, ComplaintStatus.RESOLVED),
      ComplaintStatus.RESOLVED, Set.of(ComplaintStatus.CLOSED),
      ComplaintStatus.CLOSED, Set.of()
  );

  private final ComplaintRepository complaints;
  private final ComplaintStatusChangeRepository changes;
  private final ComplaintCommentRepository comments;
  private final ComplaintFeedbackRepository feedbacks;
  private final UserRepository users;
  private final FileStorageService storage;
  private final NotificationService notificationService;
  private final DomainService domainService;
  private final Duration slaDuration;

  public ComplaintService(
      ComplaintRepository complaints,
      ComplaintStatusChangeRepository changes,
      ComplaintCommentRepository comments,
      ComplaintFeedbackRepository feedbacks,
      UserRepository users,
      FileStorageService storage,
      NotificationService notificationService,
      DomainService domainService,
      AppProperties props
  ) {
    this.complaints = complaints;
    this.changes = changes;
    this.comments = comments;
    this.feedbacks = feedbacks;
    this.users = users;
    this.storage = storage;
    this.notificationService = notificationService;
    this.domainService = domainService;
    this.slaDuration = Duration.ofHours(props.sla().hours());
  }

  @Transactional
  public ComplaintDetailResponse createComplaint(long studentId, CreateComplaintRequest req) {
    return createComplaint(studentId, req, List.of());
  }

  @Transactional
  public ComplaintDetailResponse createComplaint(long studentId, CreateComplaintRequest req, List<MultipartFile> evidenceFiles) {
    User student = users.findById(studentId).orElseThrow(() -> new NotFoundException("User not found"));
    if (student.getRole() != UserRole.STUDENT) {
      throw new AccessDeniedException("Only students can create complaints");
    }

    String category = domainService.requireActiveDomain(req.category());
    rejectDuplicateComplaint(studentId, category, req.title(), req.description());

    Instant now = Instant.now();
    ComplaintPriority priority = req.priority() == null ? ComplaintPriority.MEDIUM : req.priority();
    Complaint complaint = new Complaint(
        req.title().trim(),
        category,
        req.description().trim(),
        priority,
        student,
        now,
        now.plus(slaDuration)
    );
    complaint = complaints.save(complaint);
    changes.save(new ComplaintStatusChange(complaint, student, null, ComplaintStatus.NEW, "Complaint submitted", null, null));
    saveEvidenceComments(complaint, student, evidenceFiles);
    notificationService.notifyAdminsForCategory(
        complaint.getCategory(),
        "New complaint submitted: " + complaint.getTitle(),
        complaint.getId()
    );

    return loadDetail(complaint);
  }

  @Transactional(readOnly = true)
  public List<ComplaintListItemResponse> listMyComplaints(long studentId) {
    List<Complaint> list = complaints.findByCreatedByIdOrderByCreatedAtDesc(studentId);
    return list.stream().map(this::toListItem).toList();
  }

  @Transactional(readOnly = true)
  public ComplaintDetailResponse getComplaint(long requesterId, UserRole requesterRole, String requesterDepartment, long complaintId) {
    Complaint complaint = complaints.findById(complaintId).orElseThrow(() -> new NotFoundException("Complaint not found"));
    enforceAccess(requesterId, requesterRole, requesterDepartment, complaint);
    return loadDetail(complaint);
  }

  @Transactional(readOnly = true)
  public List<ComplaintListItemResponse> listAllComplaintsForAdmin(
      UserRole requesterRole,
      String requesterDepartment,
      Optional<ComplaintStatus> status,
      Optional<String> category,
      Optional<ComplaintPriority> priority,
      Optional<Boolean> overdue
  ) {
    if (requesterRole == UserRole.ADMIN) {
      String dept = requesterDepartment == null ? "" : requesterDepartment.trim();
      if (dept.isBlank()) {
        throw new AccessDeniedException("Admin department not assigned");
      }
      category = Optional.of(dept);
    }

    Specification<Complaint> spec = Specification.where(null);
    if (status.isPresent()) spec = spec.and(ComplaintSpecifications.hasStatus(status.get()));
    if (category.isPresent()) spec = spec.and(ComplaintSpecifications.hasCategory(category.get()));
    if (priority.isPresent()) spec = spec.and(ComplaintSpecifications.hasPriority(priority.get()));
    if (overdue.orElse(false)) spec = spec.and(ComplaintSpecifications.isOverdue(Instant.now()));

    List<Complaint> list = complaints.findAll(spec, Sort.by(Sort.Direction.DESC, "createdAt"));
    return list.stream().map(this::toListItem).toList();
  }

  @Transactional
  public ComplaintDetailResponse updateStatus(
      long adminId,
      UserRole adminRole,
      String adminDepartment,
      long complaintId,
      ComplaintStatus newStatus,
      String remarks,
      MultipartFile proofFile
  ) {
    if (adminRole != UserRole.ADMIN) {
      throw new AccessDeniedException("Only assigned admins can update complaint status and upload proof");
    }

    Complaint complaint = complaints.findById(complaintId).orElseThrow(() -> new NotFoundException("Complaint not found"));
    enforceAdminUpdateAccess(adminId, adminRole, adminDepartment, complaint);
    ComplaintStatus previous = complaint.getStatus();
    if (previous == newStatus) {
      throw new IllegalArgumentException("Complaint is already in status " + newStatus);
    }

    if (!ALLOWED_TRANSITIONS.getOrDefault(previous, Set.of()).contains(newStatus)) {
      throw new IllegalArgumentException("Invalid status transition: " + previous + " -> " + newStatus);
    }

    User admin = users.findById(adminId).orElseThrow(() -> new NotFoundException("User not found"));
    StoredFile stored = null;
    if (proofFile != null && !proofFile.isEmpty()) {
      stored = storage.storeProof(complaintId, proofFile);
      complaint.setResolutionProofPath(stored.path());
      complaint.setResolutionProofMimeType(stored.mimeType());
    }

    if ((newStatus == ComplaintStatus.RESOLVED || newStatus == ComplaintStatus.CLOSED) && complaint.getResolutionProofPath() == null) {
      throw new IllegalArgumentException("Proof upload is required when marking as " + newStatus);
    }

    Instant now = Instant.now();
    complaint.setStatus(newStatus);
    complaint.setUpdatedAt(now);

    if (newStatus == ComplaintStatus.RESOLVED && complaint.getResolvedAt() == null) {
      complaint.setResolvedAt(now);
    }
    if (newStatus == ComplaintStatus.CLOSED && complaint.getClosedAt() == null) {
      complaint.setClosedAt(now);
    }

    complaints.save(complaint);

    changes.save(new ComplaintStatusChange(
        complaint,
        admin,
        previous,
        newStatus,
        remarks,
        stored == null ? null : stored.path(),
        stored == null ? null : stored.mimeType()
    ));
    notificationService.notifyUser(
        complaint.getCreatedBy().getId(),
        "Your complaint \"" + complaint.getTitle() + "\" is now " + newStatus,
        complaintId
    );

    return loadDetail(complaint);
  }

  @Transactional(readOnly = true)
  public ProofResource getProof(long requesterId, UserRole requesterRole, String requesterDepartment, long complaintId) {
    Complaint complaint = complaints.findById(complaintId).orElseThrow(() -> new NotFoundException("Complaint not found"));
    enforceAccess(requesterId, requesterRole, requesterDepartment, complaint);
    if (complaint.getResolutionProofPath() == null) {
      throw new NotFoundException("No proof uploaded for this complaint");
    }
    Resource resource = storage.loadAsResource(complaint.getResolutionProofPath());
    String mimeType = complaint.getResolutionProofMimeType() == null ? "application/octet-stream" : complaint.getResolutionProofMimeType();
    return new ProofResource(resource, mimeType);
  }

  @Transactional(readOnly = true)
  public AttachmentResource getCommentAttachment(long requesterId, UserRole requesterRole, String requesterDepartment, long complaintId, long commentId) {
    Complaint complaint = complaints.findById(complaintId).orElseThrow(() -> new NotFoundException("Complaint not found"));
    enforceAccess(requesterId, requesterRole, requesterDepartment, complaint);

    ComplaintComment comment = comments.findByIdAndComplaintId(commentId, complaintId)
        .orElseThrow(() -> new NotFoundException("Comment not found"));
    if (comment.getAttachmentPath() == null) {
      throw new NotFoundException("No attachment found for this comment");
    }

    Resource resource = storage.loadAsResource(comment.getAttachmentPath());
    String mimeType = comment.getAttachmentMimeType() == null ? "application/octet-stream" : comment.getAttachmentMimeType();
    return new AttachmentResource(resource, mimeType, comment.getAttachmentOriginalName());
  }

  @Transactional
  public ComplaintDetailResponse addComment(
      long requesterId,
      UserRole requesterRole,
      String requesterDepartment,
      long complaintId,
      String message,
      MultipartFile attachment
  ) {
    Complaint complaint = complaints.findById(complaintId).orElseThrow(() -> new NotFoundException("Complaint not found"));
    enforceAccess(requesterId, requesterRole, requesterDepartment, complaint);

    User author = users.findById(requesterId).orElseThrow(() -> new NotFoundException("User not found"));
    String trimmedMessage = normalizeOptionalText(message);
    if (trimmedMessage == null && (attachment == null || attachment.isEmpty())) {
      throw new IllegalArgumentException("Comment or attachment is required");
    }

    createCommentRecord(complaint, author, trimmedMessage, attachment, false);
    complaint.setUpdatedAt(Instant.now());
    complaints.save(complaint);
    notifyCommentParticipants(complaint, author);
    return loadDetail(complaint);
  }

  @Transactional
  public ComplaintDetailResponse submitFeedback(long studentId, long complaintId, SubmitFeedbackRequest req) {
    Complaint complaint = complaints.findById(complaintId).orElseThrow(() -> new NotFoundException("Complaint not found"));
    if (complaint.getCreatedBy().getId() != studentId) {
      throw new AccessDeniedException("Only the complaint owner can submit feedback");
    }
    if (complaint.getStatus() != ComplaintStatus.RESOLVED && complaint.getStatus() != ComplaintStatus.CLOSED) {
      throw new IllegalArgumentException("Feedback can only be submitted after resolution");
    }

    User student = users.findById(studentId).orElseThrow(() -> new NotFoundException("User not found"));
    ComplaintFeedback feedback = feedbacks.findByComplaintId(complaintId)
        .orElseGet(() -> new ComplaintFeedback(complaint, student, req.rating(), normalizeOptionalText(req.comment())));
    feedback.setRating(req.rating());
    feedback.setComment(normalizeOptionalText(req.comment()));
    feedback.touch();
    feedbacks.save(feedback);

    notificationService.notifyAdminsForCategory(
        complaint.getCategory(),
        "Student feedback received for complaint \"" + complaint.getTitle() + "\"",
        complaintId
    );
    return loadDetail(complaint);
  }

  @Transactional
  public ComplaintDetailResponse requestSuperAdminReview(long studentId, long complaintId, RequestSuperAdminReviewRequest req) {
    return requestSuperAdminReview(studentId, complaintId, req.reason(), null);
  }

  @Transactional
  public ComplaintDetailResponse requestSuperAdminReview(long studentId, long complaintId, String reason, MultipartFile attachment) {
    Complaint complaint = complaints.findById(complaintId).orElseThrow(() -> new NotFoundException("Complaint not found"));
    if (complaint.getCreatedBy().getId() != studentId) {
      throw new AccessDeniedException("Only the complaint owner can request super admin review");
    }
    if (complaint.isEscalationRequested()) {
      throw new IllegalArgumentException("Super admin review has already been requested for this complaint");
    }

    List<ComplaintStatusChange> history = changes.findByComplaintIdOrderByChangedAtAsc(complaintId);
    List<ComplaintComment> commentList = comments.findByComplaintIdOrderByCreatedAtAsc(complaintId);
    boolean adminResponded = complaint.getAssignedAdmin() != null
        || history.stream().anyMatch(change -> change.getChangedBy().getRole() == UserRole.ADMIN)
        || commentList.stream().anyMatch(comment -> comment.getAuthor().getRole() == UserRole.ADMIN);
    if (!adminResponded) {
      throw new IllegalArgumentException("You can request super admin review after an admin has been assigned or has responded.");
    }

    String normalizedReason = normalizeOptionalText(reason);
    if (normalizedReason == null) {
      throw new IllegalArgumentException("Please share why you want super admin review.");
    }

    Instant now = Instant.now();
    complaint.setEscalationRequested(true);
    complaint.setEscalationRequestedAt(now);
    complaint.setEscalationReason(normalizedReason);
    complaint.setUpdatedAt(now);
    complaints.save(complaint);

    User student = users.findById(studentId).orElseThrow(() -> new NotFoundException("User not found"));
    String escalationMessage = "Student requested super admin review: " + normalizedReason;
    if (attachment != null && !attachment.isEmpty()) {
      escalationMessage += "\nAttached current image/video for escalation review.";
    }
    createCommentRecord(complaint, student, escalationMessage, attachment, false);

    notificationService.notifySuperAdmins(
        "Student requested super admin review for complaint \"" + complaint.getTitle() + "\"",
        complaint.getId()
    );
    if (complaint.getAssignedAdmin() != null) {
      notificationService.notifyUser(
          complaint.getAssignedAdmin().getId(),
          "Complaint \"" + complaint.getTitle() + "\" has been escalated to super admin review by the student.",
          complaint.getId()
      );
    }

    return loadDetail(complaint);
  }

  @Transactional
  public ComplaintDetailResponse assignComplaint(long complaintId, Long adminId) {
    Complaint complaint = complaints.findById(complaintId).orElseThrow(() -> new NotFoundException("Complaint not found"));
    if (adminId == null) {
      complaint.setAssignedAdmin(null);
      complaint.setAssignedAt(null);
      complaint.setUpdatedAt(Instant.now());
      complaints.save(complaint);
      return loadDetail(complaint);
    }

    User admin = users.findById(adminId).orElseThrow(() -> new NotFoundException("Admin not found"));
    if (admin.getRole() != UserRole.ADMIN) {
      throw new IllegalArgumentException("Only ADMIN users can be assigned to complaints");
    }
    if (!admin.isEnabled()) {
      throw new IllegalArgumentException("Assigned admin account is disabled");
    }
    if (admin.getDepartment() == null || !admin.getDepartment().equalsIgnoreCase(complaint.getCategory())) {
      throw new IllegalArgumentException("Assigned admin must belong to the complaint domain");
    }

    complaint.setAssignedAdmin(admin);
    complaint.setAssignedAt(Instant.now());
    complaint.setUpdatedAt(Instant.now());
    complaints.save(complaint);

    notificationService.notifyUser(
        admin.getId(),
        "Complaint \"" + complaint.getTitle() + "\" has been assigned to you",
        complaint.getId()
    );
    notificationService.notifyUser(
        complaint.getCreatedBy().getId(),
        "Your complaint \"" + complaint.getTitle() + "\" has been assigned to " + admin.getFullName(),
        complaint.getId()
    );

    return loadDetail(complaint);
  }

  @Transactional
  public ComplaintDetailResponse setDeadline(long complaintId, Instant deadline) {
    Complaint complaint = complaints.findById(complaintId).orElseThrow(() -> new NotFoundException("Complaint not found"));
    if (deadline.isBefore(complaint.getCreatedAt())) {
      throw new IllegalArgumentException("Deadline cannot be earlier than the complaint creation time");
    }

    complaint.setSlaDueAt(deadline);
    complaint.setUpdatedAt(Instant.now());
    complaints.save(complaint);

    List<Long> recipients = new ArrayList<>();
    recipients.add(complaint.getCreatedBy().getId());
    if (complaint.getAssignedAdmin() != null) {
      recipients.add(complaint.getAssignedAdmin().getId());
    }
    notificationService.notifyUsers(recipients, "Deadline updated for complaint \"" + complaint.getTitle() + "\"", complaint.getId());
    return loadDetail(complaint);
  }

  @Transactional
  public void warnAboutComplaint(long complaintId, String warningMessage) {
    Complaint complaint = complaints.findById(complaintId).orElseThrow(() -> new NotFoundException("Complaint not found"));
    String message = normalizeOptionalText(warningMessage);
    if (message == null) {
      message = "Complaint \"" + complaint.getTitle() + "\" is overdue and needs attention.";
    }

    if (complaint.getAssignedAdmin() != null) {
      notificationService.notifyUser(complaint.getAssignedAdmin().getId(), message, complaint.getId());
      return;
    }

    notificationService.notifyAdminsForCategory(complaint.getCategory(), message, complaint.getId());
  }

  private void enforceAccess(long requesterId, UserRole requesterRole, String requesterDepartment, Complaint complaint) {
    if (requesterRole == UserRole.STUDENT) {
      long ownerId = complaint.getCreatedBy().getId();
      if (ownerId != requesterId) {
        throw new AccessDeniedException("Not allowed to access this complaint");
      }
      return;
    }

    if (requesterRole == UserRole.ADMIN) {
      enforceAdminDepartmentAccess(requesterRole, requesterDepartment, complaint);
    }
  }

  private void enforceAdminDepartmentAccess(UserRole adminRole, String adminDepartment, Complaint complaint) {
    if (adminRole != UserRole.ADMIN) return;
    String dept = adminDepartment == null ? "" : adminDepartment.trim();
    if (dept.isBlank()) {
      throw new AccessDeniedException("Admin department not assigned");
    }
    if (!complaint.getCategory().trim().equalsIgnoreCase(dept)) {
      throw new AccessDeniedException("Not allowed to manage this complaint category");
    }
  }

  private void enforceAdminUpdateAccess(long adminId, UserRole adminRole, String adminDepartment, Complaint complaint) {
    enforceAdminDepartmentAccess(adminRole, adminDepartment, complaint);
    if (adminRole == UserRole.ADMIN && complaint.getAssignedAdmin() != null && complaint.getAssignedAdmin().getId() != adminId) {
      throw new AccessDeniedException("This complaint is assigned to another admin");
    }
  }

  private ComplaintListItemResponse toListItem(Complaint complaint) {
    return new ComplaintListItemResponse(
        complaint.getId(),
        complaint.getCreatedBy().getEmail(),
        complaint.getCreatedBy().getFullName(),
        complaint.getAssignedAdmin() == null ? null : complaint.getAssignedAdmin().getId(),
        complaint.getAssignedAdmin() == null ? null : complaint.getAssignedAdmin().getEmail(),
        complaint.getAssignedAdmin() == null ? null : complaint.getAssignedAdmin().getFullName(),
        complaint.getTitle(),
        complaint.getCategory(),
        complaint.getStatus(),
        complaint.getPriority(),
        complaint.getCreatedAt(),
        complaint.getUpdatedAt(),
        complaint.getSlaDueAt(),
        isOverdue(complaint),
        complaint.getResolutionProofPath() != null,
        complaint.isEscalationRequested()
    );
  }

  private ComplaintDetailResponse toDetailResponse(
      Complaint complaint,
      List<ComplaintStatusChange> history,
      List<ComplaintComment> commentList,
      Optional<ComplaintFeedback> feedback
  ) {
    List<ComplaintStatusChangeResponse> historyDtos = history.stream().map(this::toHistoryDto).toList();
    List<ComplaintCommentResponse> commentDtos = commentList.stream().map(ComplaintCommentResponse::fromComment).toList();
    return new ComplaintDetailResponse(
        complaint.getId(),
        complaint.getCreatedBy().getEmail(),
        complaint.getCreatedBy().getFullName(),
        complaint.getAssignedAdmin() == null ? null : complaint.getAssignedAdmin().getId(),
        complaint.getAssignedAdmin() == null ? null : complaint.getAssignedAdmin().getEmail(),
        complaint.getAssignedAdmin() == null ? null : complaint.getAssignedAdmin().getFullName(),
        complaint.getTitle(),
        complaint.getCategory(),
        complaint.getDescription(),
        complaint.getStatus(),
        complaint.getPriority(),
        complaint.getCreatedAt(),
        complaint.getUpdatedAt(),
        complaint.getSlaDueAt(),
        isOverdue(complaint),
        complaint.getResolutionProofPath() != null,
        complaint.isEscalationRequested(),
        complaint.getEscalationRequestedAt(),
        complaint.getEscalationReason(),
        historyDtos,
        commentDtos,
        feedback.map(ComplaintFeedbackResponse::fromFeedback).orElse(null)
    );
  }

  private ComplaintStatusChangeResponse toHistoryDto(ComplaintStatusChange change) {
    return new ComplaintStatusChangeResponse(
        change.getId(),
        change.getPreviousStatus(),
        change.getNewStatus(),
        change.getChangedBy().getEmail(),
        change.getChangedBy().getFullName(),
        change.getChangedBy().getRole(),
        change.getRemarks(),
        change.getProofPath() != null,
        change.getChangedAt()
    );
  }

  private boolean isOverdue(Complaint complaint) {
    if (complaint.getStatus() == ComplaintStatus.RESOLVED || complaint.getStatus() == ComplaintStatus.CLOSED) {
      return false;
    }
    return Instant.now().isAfter(complaint.getSlaDueAt());
  }

  private ComplaintDetailResponse loadDetail(Complaint complaint) {
    List<ComplaintStatusChange> history = changes.findByComplaintIdOrderByChangedAtAsc(complaint.getId());
    List<ComplaintComment> commentList = comments.findByComplaintIdOrderByCreatedAtAsc(complaint.getId());
    Optional<ComplaintFeedback> feedback = feedbacks.findByComplaintId(complaint.getId());
    return toDetailResponse(complaint, history, commentList, feedback);
  }

  private void saveEvidenceComments(Complaint complaint, User student, List<MultipartFile> evidenceFiles) {
    if (evidenceFiles == null) return;
    for (MultipartFile evidenceFile : evidenceFiles) {
      if (evidenceFile == null || evidenceFile.isEmpty()) continue;
      createCommentRecord(complaint, student, "Initial evidence uploaded", evidenceFile, true);
    }
  }

  private ComplaintComment createCommentRecord(
      Complaint complaint,
      User author,
      String message,
      MultipartFile attachment,
      boolean initialEvidence
  ) {
    StoredFile stored = null;
    if (attachment != null && !attachment.isEmpty()) {
      stored = initialEvidence ? storage.storeEvidence(complaint.getId(), attachment) : storage.storeCommentAttachment(complaint.getId(), attachment);
    }

    ComplaintComment comment = new ComplaintComment(
        complaint,
        author,
        message,
        stored == null ? null : stored.path(),
        stored == null ? null : stored.mimeType(),
        stored == null ? null : stored.originalFilename()
    );
    return comments.save(comment);
  }

  private void notifyCommentParticipants(Complaint complaint, User author) {
    LinkedHashSet<Long> recipients = new LinkedHashSet<>();
    if (complaint.getCreatedBy().getId() != author.getId()) {
      recipients.add(complaint.getCreatedBy().getId());
    }
    if (complaint.getAssignedAdmin() != null && complaint.getAssignedAdmin().getId() != author.getId()) {
      recipients.add(complaint.getAssignedAdmin().getId());
    }

    if (author.getRole() == UserRole.STUDENT && complaint.getAssignedAdmin() == null) {
      users.findByRoleInAndEnabledTrueAndDepartmentIgnoreCase(List.of(UserRole.ADMIN), complaint.getCategory()).stream()
          .map(User::getId)
          .filter(id -> id != author.getId())
          .forEach(recipients::add);
    }

    if (!recipients.isEmpty()) {
      notificationService.notifyUsers(
          recipients.stream().toList(),
          "New comment on complaint \"" + complaint.getTitle() + "\"",
          complaint.getId()
      );
    }
  }

  private void rejectDuplicateComplaint(long studentId, String category, String title, String description) {
    String normalizedTitle = normalizeComparableText(title);
    String normalizedDescription = normalizeComparableText(description);

    complaints.findByCreatedByIdOrderByCreatedAtDesc(studentId).stream()
        .filter(existing -> existing.getStatus() != ComplaintStatus.CLOSED)
        .filter(existing -> existing.getCategory().equalsIgnoreCase(category))
        .filter(existing ->
            normalizeComparableText(existing.getTitle()).equals(normalizedTitle)
                || normalizeComparableText(existing.getDescription()).equals(normalizedDescription))
        .findFirst()
        .ifPresent(existing -> {
          throw new IllegalArgumentException("Possible duplicate complaint detected. Review complaint #" + existing.getId() + " before submitting again.");
        });
  }

  private String normalizeComparableText(String value) {
    if (value == null) return "";
    return value.trim().toLowerCase().replaceAll("[^a-z0-9]+", " ").replaceAll("\\s+", " ").trim();
  }

  private String normalizeOptionalText(String value) {
    if (value == null) return null;
    String trimmed = value.trim();
    return trimmed.isBlank() ? null : trimmed;
  }

  public record ProofResource(Resource resource, String mimeType) {}

  public record AttachmentResource(Resource resource, String mimeType, String filename) {}
}
