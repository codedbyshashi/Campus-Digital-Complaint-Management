package com.campuscomplaint.notification;

import com.campuscomplaint.common.NotFoundException;
import com.campuscomplaint.notification.dto.NotificationResponse;
import com.campuscomplaint.user.User;
import com.campuscomplaint.user.UserRepository;
import com.campuscomplaint.user.UserRole;
import java.io.IOException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@Service
public class NotificationService {
  private final NotificationRepository notifications;
  private final UserRepository users;
  private final EmailNotificationService emailNotificationService;

  private final Map<Long, List<SseEmitter>> emittersByUserId = new ConcurrentHashMap<>();

  public NotificationService(NotificationRepository notifications, UserRepository users, EmailNotificationService emailNotificationService) {
    this.notifications = notifications;
    this.users = users;
    this.emailNotificationService = emailNotificationService;
  }

  @Transactional
  public Notification notifyUser(long recipientUserId, String message, Long complaintId) {
    User recipient = users.findById(recipientUserId).orElseThrow(() -> new NotFoundException("User not found"));
    Notification n = notifications.save(new Notification(recipient, message, complaintId));
    push(recipientUserId, toResponse(n));
    emailNotificationService.sendNotificationEmail(recipient, message, complaintId);
    return n;
  }

  @Transactional
  public void notifyUsers(List<Long> recipientUserIds, String message, Long complaintId) {
    recipientUserIds.stream().distinct().forEach(userId -> notifyUser(userId, message, complaintId));
  }

  @Transactional
  public void notifyAllAdmins(String message, Long complaintId) {
    notifyAdminsForCategory(null, message, complaintId);
  }

  @Transactional
  public void notifySuperAdmins(String message, Long complaintId) {
    List<Long> recipientIds = users.findByRoleInAndEnabledTrue(List.of(UserRole.SUPER_ADMIN)).stream()
        .map(User::getId)
        .toList();
    notifyUsers(recipientIds, message, complaintId);
  }

  @Transactional
  public void notifyAdminsForCategory(String category, String message, Long complaintId) {
    List<User> superAdmins = users.findByRoleInAndEnabledTrue(List.of(UserRole.SUPER_ADMIN));
    List<User> scopedAdmins = (category == null || category.isBlank())
        ? List.of()
        : users.findByRoleInAndEnabledTrueAndDepartmentIgnoreCase(List.of(UserRole.ADMIN), category.trim());

    List<User> recipients = mergeUniqueById(superAdmins, scopedAdmins);
    for (User u : recipients) {
      Notification n = notifications.save(new Notification(u, message, complaintId));
      push(u.getId(), toResponse(n));
      emailNotificationService.sendNotificationEmail(u, message, complaintId);
    }
  }

  @Transactional(readOnly = true)
  public List<NotificationResponse> listMyNotifications(long userId) {
    return notifications.findByRecipientIdOrderByCreatedAtDesc(userId).stream()
        .map(this::toResponse)
        .toList();
  }

  @Transactional
  public void markRead(long userId, long notificationId) {
    Notification n = notifications.findById(notificationId).orElseThrow(() -> new NotFoundException("Notification not found"));
    if (n.getRecipient().getId() != userId) {
      throw new AccessDeniedException("Not allowed");
    }
    n.markRead();
    notifications.save(n);
  }

  public SseEmitter subscribe(long userId) {
    SseEmitter emitter = new SseEmitter(Duration.ofMinutes(30).toMillis());
    emittersByUserId.compute(userId, (id, list) -> {
      List<SseEmitter> updated = list == null ? new ArrayList<>() : new ArrayList<>(list);
      updated.add(emitter);
      return updated;
    });

    emitter.onCompletion(() -> removeEmitter(userId, emitter));
    emitter.onTimeout(() -> removeEmitter(userId, emitter));
    emitter.onError(e -> removeEmitter(userId, emitter));

    return emitter;
  }

  private void push(long userId, NotificationResponse payload) {
    List<SseEmitter> emitters = emittersByUserId.getOrDefault(userId, List.of());
    if (emitters.isEmpty()) return;

    List<SseEmitter> remaining = new ArrayList<>();
    for (SseEmitter emitter : emitters) {
      try {
        emitter.send(SseEmitter.event().name("notification").data(payload));
        remaining.add(emitter);
      } catch (IOException e) {
        // drop
      }
    }
    if (remaining.isEmpty()) {
      emittersByUserId.remove(userId);
    } else {
      emittersByUserId.put(userId, remaining);
    }
  }

  private void removeEmitter(long userId, SseEmitter emitter) {
    emittersByUserId.computeIfPresent(userId, (id, list) -> {
      List<SseEmitter> updated = new ArrayList<>(list);
      updated.remove(emitter);
      return updated.isEmpty() ? null : updated;
    });
  }

  private NotificationResponse toResponse(Notification n) {
    return new NotificationResponse(n.getId(), n.getMessage(), n.getComplaintId(), n.getCreatedAt(), n.isRead());
  }

  private List<User> mergeUniqueById(List<User> a, List<User> b) {
    Map<Long, User> map = new ConcurrentHashMap<>();
    for (User u : a) map.put(u.getId(), u);
    for (User u : b) map.put(u.getId(), u);
    return map.values().stream().toList();
  }
}
