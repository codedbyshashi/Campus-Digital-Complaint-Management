package com.campuscomplaint.complaint;

import com.campuscomplaint.complaint.dto.ComplaintDetailResponse;
import com.campuscomplaint.complaint.dto.ComplaintListItemResponse;
import com.campuscomplaint.user.UserPrincipal;
import java.util.List;
import java.util.Optional;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/admin/complaints")
@PreAuthorize("hasAnyRole('ADMIN','SUPER_ADMIN')")
public class AdminComplaintController {
  private final ComplaintService complaintService;

  public AdminComplaintController(ComplaintService complaintService) {
    this.complaintService = complaintService;
  }

  @GetMapping
  public List<ComplaintListItemResponse> list(
      @AuthenticationPrincipal UserPrincipal principal,
      @RequestParam Optional<ComplaintStatus> status,
      @RequestParam Optional<String> category,
      @RequestParam Optional<ComplaintPriority> priority,
      @RequestParam Optional<Boolean> overdue
  ) {
    return complaintService.listAllComplaintsForAdmin(principal.getRole(), principal.getDepartment(), status, category, priority, overdue);
  }

  @PatchMapping(value = "/{id}/status", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
  @PreAuthorize("hasRole('ADMIN')")
  public ComplaintDetailResponse updateStatus(
      @AuthenticationPrincipal UserPrincipal principal,
      @PathVariable long id,
      @RequestParam ComplaintStatus newStatus,
      @RequestParam(required = false) String remarks,
      @RequestPart(required = false) MultipartFile proof
  ) {
    return complaintService.updateStatus(principal.getId(), principal.getRole(), principal.getDepartment(), id, newStatus, remarks, proof);
  }
}
