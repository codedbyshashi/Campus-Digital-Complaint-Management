package com.campuscomplaint.complaint;

import com.campuscomplaint.complaint.dto.ComplaintDetailResponse;
import com.campuscomplaint.complaint.dto.ComplaintListItemResponse;
import com.campuscomplaint.complaint.dto.CreateComplaintRequest;
import com.campuscomplaint.complaint.dto.RequestSuperAdminReviewRequest;
import com.campuscomplaint.complaint.dto.SubmitFeedbackRequest;
import com.campuscomplaint.user.UserPrincipal;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/complaints")
public class ComplaintController {
  private final ComplaintService complaintService;

  public ComplaintController(ComplaintService complaintService) {
    this.complaintService = complaintService;
  }

  @PostMapping
  @PreAuthorize("hasRole('STUDENT')")
  public ComplaintDetailResponse create(@AuthenticationPrincipal UserPrincipal principal, @Valid @RequestBody CreateComplaintRequest req) {
    return complaintService.createComplaint(principal.getId(), req);
  }

  @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
  @PreAuthorize("hasRole('STUDENT')")
  public ComplaintDetailResponse createWithEvidence(
      @AuthenticationPrincipal UserPrincipal principal,
      @RequestParam String title,
      @RequestParam String category,
      @RequestParam String description,
      @RequestParam(required = false) ComplaintPriority priority,
      @RequestPart(value = "evidenceFiles", required = false) List<MultipartFile> evidenceFiles
  ) {
    return complaintService.createComplaint(principal.getId(), new CreateComplaintRequest(title, category, description, priority), evidenceFiles);
  }

  @GetMapping("/mine")
  @PreAuthorize("hasRole('STUDENT')")
  public List<ComplaintListItemResponse> mine(@AuthenticationPrincipal UserPrincipal principal) {
    return complaintService.listMyComplaints(principal.getId());
  }

  @GetMapping("/{id}")
  public ComplaintDetailResponse get(@AuthenticationPrincipal UserPrincipal principal, @PathVariable long id) {
    return complaintService.getComplaint(principal.getId(), principal.getRole(), principal.getDepartment(), id);
  }

  @GetMapping("/{id}/proof")
  public ResponseEntity<?> proof(@AuthenticationPrincipal UserPrincipal principal, @PathVariable long id) {
    ComplaintService.ProofResource proof = complaintService.getProof(principal.getId(), principal.getRole(), principal.getDepartment(), id);
    return ResponseEntity.ok()
        .contentType(MediaType.parseMediaType(proof.mimeType()))
        .body(proof.resource());
  }

  @PostMapping(value = "/{id}/comments", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
  public ComplaintDetailResponse addComment(
      @AuthenticationPrincipal UserPrincipal principal,
      @PathVariable long id,
      @RequestParam(required = false) String message,
      @RequestPart(value = "attachment", required = false) MultipartFile attachment
  ) {
    return complaintService.addComment(principal.getId(), principal.getRole(), principal.getDepartment(), id, message, attachment);
  }

  @GetMapping("/{id}/comments/{commentId}/attachment")
  public ResponseEntity<?> commentAttachment(
      @AuthenticationPrincipal UserPrincipal principal,
      @PathVariable long id,
      @PathVariable long commentId
  ) {
    ComplaintService.AttachmentResource attachment = complaintService.getCommentAttachment(
        principal.getId(),
        principal.getRole(),
        principal.getDepartment(),
        id,
        commentId
    );
    return ResponseEntity.ok()
        .contentType(MediaType.parseMediaType(attachment.mimeType()))
        .body(attachment.resource());
  }

  @PostMapping("/{id}/feedback")
  @PreAuthorize("hasRole('STUDENT')")
  public ComplaintDetailResponse submitFeedback(
      @AuthenticationPrincipal UserPrincipal principal,
      @PathVariable long id,
      @Valid @RequestBody SubmitFeedbackRequest req
  ) {
    return complaintService.submitFeedback(principal.getId(), id, req);
  }

  @PostMapping("/{id}/escalation")
  @PreAuthorize("hasRole('STUDENT')")
  public ComplaintDetailResponse requestSuperAdminReview(
      @AuthenticationPrincipal UserPrincipal principal,
      @PathVariable long id,
      @Valid @RequestBody RequestSuperAdminReviewRequest req
  ) {
    return complaintService.requestSuperAdminReview(principal.getId(), id, req);
  }

  @PostMapping(value = "/{id}/escalation", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
  @PreAuthorize("hasRole('STUDENT')")
  public ComplaintDetailResponse requestSuperAdminReviewWithAttachment(
      @AuthenticationPrincipal UserPrincipal principal,
      @PathVariable long id,
      @RequestParam String reason,
      @RequestPart(value = "attachment", required = false) MultipartFile attachment
  ) {
    return complaintService.requestSuperAdminReview(principal.getId(), id, reason, attachment);
  }
}
