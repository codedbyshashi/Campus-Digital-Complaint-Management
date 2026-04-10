package com.campuscomplaint.superadmin;

import com.campuscomplaint.common.NotFoundException;
import com.campuscomplaint.complaint.ComplaintCommentRepository;
import com.campuscomplaint.complaint.ComplaintRepository;
import com.campuscomplaint.complaint.ComplaintStatusChangeRepository;
import com.campuscomplaint.notification.NotificationRepository;
import com.campuscomplaint.user.User;
import com.campuscomplaint.user.UserRepository;
import com.campuscomplaint.user.UserRole;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminAccountService {
  private final UserRepository users;
  private final ComplaintRepository complaints;
  private final ComplaintCommentRepository comments;
  private final ComplaintStatusChangeRepository statusChanges;
  private final NotificationRepository notifications;

  public AdminAccountService(
      UserRepository users,
      ComplaintRepository complaints,
      ComplaintCommentRepository comments,
      ComplaintStatusChangeRepository statusChanges,
      NotificationRepository notifications
  ) {
    this.users = users;
    this.complaints = complaints;
    this.comments = comments;
    this.statusChanges = statusChanges;
    this.notifications = notifications;
  }

  @Transactional
  public void setAdminEnabled(long id, boolean enabled) {
    User user = users.findById(id).orElseThrow(() -> new NotFoundException("User not found"));
    if (user.getRole() != UserRole.ADMIN) {
      throw new IllegalArgumentException("Only ADMIN accounts can be updated via this endpoint");
    }
    user.setEnabled(enabled);
    users.save(user);
  }

  @Transactional
  public void deleteAdmin(long id) {
    User user = users.findById(id).orElseThrow(() -> new NotFoundException("User not found"));
    if (user.getRole() != UserRole.ADMIN) {
      throw new IllegalArgumentException("Only ADMIN accounts can be deleted via this endpoint");
    }

    long assignedComplaintCount = complaints.countByAssignedAdminId(id);
    if (assignedComplaintCount > 0) {
      throw new IllegalArgumentException(
          "Cannot delete this admin because " + assignedComplaintCount + " complaint(s) still reference the account. Reassign the complaints or disable the admin instead."
      );
    }

    long commentCount = comments.countByAuthorId(id);
    long auditCount = statusChanges.countByChangedById(id);
    if (auditCount > 0 || commentCount > 0) {
      throw new IllegalArgumentException("Cannot delete this admin because the account has complaint history or comments. Disable it instead.");
    }

    notifications.deleteByRecipientId(id);
    users.delete(user);
  }
}
