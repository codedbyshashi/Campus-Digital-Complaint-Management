package com.campuscomplaint.superadmin;

import com.campuscomplaint.complaint.ComplaintService;
import com.campuscomplaint.complaint.dto.ComplaintDetailResponse;
import com.campuscomplaint.domain.DomainService;
import com.campuscomplaint.domain.dto.CreateDomainRequest;
import com.campuscomplaint.domain.dto.DomainResponse;
import com.campuscomplaint.domain.dto.UpdateDomainRequest;
import com.campuscomplaint.superadmin.dto.AdminUserResponse;
import com.campuscomplaint.superadmin.dto.AnalyticsResponse;
import com.campuscomplaint.superadmin.dto.AssignComplaintRequest;
import com.campuscomplaint.superadmin.dto.CreateAdminRequest;
import com.campuscomplaint.superadmin.dto.SetComplaintDeadlineRequest;
import com.campuscomplaint.superadmin.dto.WarnComplaintRequest;
import com.campuscomplaint.user.User;
import com.campuscomplaint.user.UserRepository;
import com.campuscomplaint.user.UserRole;
import com.campuscomplaint.user.UserService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/super-admin")
@PreAuthorize("hasRole('SUPER_ADMIN')")
public class SuperAdminController {
  private final UserRepository users;
  private final UserService userService;
  private final AdminAccountService adminAccountService;
  private final AnalyticsService analyticsService;
  private final ComplaintService complaintService;
  private final DomainService domainService;

  public SuperAdminController(
      UserRepository users,
      UserService userService,
      AdminAccountService adminAccountService,
      AnalyticsService analyticsService,
      ComplaintService complaintService,
      DomainService domainService
  ) {
    this.users = users;
    this.userService = userService;
    this.adminAccountService = adminAccountService;
    this.analyticsService = analyticsService;
    this.complaintService = complaintService;
    this.domainService = domainService;
  }

  @GetMapping("/admins")
  public List<AdminUserResponse> listAdmins() {
    return users.findByRoleOrderByCreatedAtDesc(UserRole.ADMIN).stream()
        .map(AdminUserResponse::fromUser)
        .toList();
  }

  @PostMapping("/admins")
  public AdminUserResponse createAdmin(@Valid @RequestBody CreateAdminRequest req) {
    User user = userService.createAdmin(req.email(), req.fullName(), req.password(), UserRole.ADMIN, req.department());
    return AdminUserResponse.fromUser(user);
  }

  @PatchMapping("/admins/{id}/enable")
  public void enableAdmin(@PathVariable long id) {
    adminAccountService.setAdminEnabled(id, true);
  }

  @PatchMapping("/admins/{id}/disable")
  public void disableAdmin(@PathVariable long id) {
    adminAccountService.setAdminEnabled(id, false);
  }

  @DeleteMapping("/admins/{id}")
  public void deleteAdmin(@PathVariable long id) {
    adminAccountService.deleteAdmin(id);
  }

  @GetMapping("/analytics")
  public AnalyticsResponse analytics() {
    return analyticsService.getAnalytics();
  }

  @GetMapping("/domains")
  public List<DomainResponse> domains() {
    return domainService.listAll();
  }

  @PostMapping("/domains")
  public DomainResponse createDomain(@Valid @RequestBody CreateDomainRequest req) {
    return domainService.create(req);
  }

  @PatchMapping("/domains/{id}")
  public DomainResponse updateDomain(@PathVariable long id, @Valid @RequestBody UpdateDomainRequest req) {
    return domainService.update(id, req);
  }

  @DeleteMapping("/domains/{id}")
  public void deleteDomain(@PathVariable long id) {
    domainService.delete(id);
  }

  @PatchMapping("/complaints/{id}/assignment")
  public ComplaintDetailResponse assignComplaint(@PathVariable long id, @RequestBody AssignComplaintRequest req) {
    return complaintService.assignComplaint(id, req.adminId());
  }

  @PatchMapping("/complaints/{id}/deadline")
  public ComplaintDetailResponse setDeadline(@PathVariable long id, @Valid @RequestBody SetComplaintDeadlineRequest req) {
    return complaintService.setDeadline(id, req.deadline());
  }

  @PostMapping("/complaints/{id}/warn")
  public void warnComplaint(@PathVariable long id, @Valid @RequestBody WarnComplaintRequest req) {
    complaintService.warnAboutComplaint(id, req.message());
  }
}
