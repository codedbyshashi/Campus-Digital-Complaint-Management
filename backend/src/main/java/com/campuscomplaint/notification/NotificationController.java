package com.campuscomplaint.notification;

import com.campuscomplaint.notification.dto.NotificationResponse;
import com.campuscomplaint.user.UserPrincipal;
import java.util.List;
import org.springframework.http.MediaType;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {
  private final NotificationService notificationService;

  public NotificationController(NotificationService notificationService) {
    this.notificationService = notificationService;
  }

  @GetMapping
  public List<NotificationResponse> list(@AuthenticationPrincipal UserPrincipal principal) {
    return notificationService.listMyNotifications(principal.getId());
  }

  @PatchMapping("/{id}/read")
  public void markRead(@AuthenticationPrincipal UserPrincipal principal, @PathVariable long id) {
    notificationService.markRead(principal.getId(), id);
  }

  @GetMapping(path = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
  public SseEmitter stream(@AuthenticationPrincipal UserPrincipal principal) {
    return notificationService.subscribe(principal.getId());
  }
}

