package com.campuscomplaint.notification;

import com.campuscomplaint.config.AppProperties;
import com.campuscomplaint.user.User;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class EmailNotificationService {
  private static final Logger log = LoggerFactory.getLogger(EmailNotificationService.class);

  private final Optional<JavaMailSender> mailSender;
  private final AppProperties props;
  private final String mailHost;

  public EmailNotificationService(Optional<JavaMailSender> mailSender, AppProperties props, @Value("${spring.mail.host:}") String mailHost) {
    this.mailSender = mailSender;
    this.props = props;
    this.mailHost = mailHost;
  }

  public void sendNotificationEmail(User recipient, String message, Long complaintId) {
    AppProperties.Notifications notifications = props.notifications();
    if (notifications == null || notifications.email() == null || !notifications.email().enabled()) {
      return;
    }
    if (mailSender.isEmpty()) {
      log.warn("Email notifications are enabled, but JavaMailSender is not available.");
      return;
    }
    if (mailHost == null || mailHost.isBlank()) {
      return;
    }

    String from = notifications.email().from();
    if (from == null || from.isBlank()) {
      log.warn("Email notifications are enabled, but no sender address is configured.");
      return;
    }

    try {
      SimpleMailMessage email = new SimpleMailMessage();
      email.setFrom(from);
      email.setTo(recipient.getEmail());
      email.setSubject(buildSubject(message, complaintId));
      email.setText(buildBody(recipient, message, complaintId));
      mailSender.get().send(email);
    } catch (Exception ex) {
      log.warn("Failed to send notification email to {}", recipient.getEmail(), ex);
    }
  }

  private String buildSubject(String message, Long complaintId) {
    if (complaintId != null) {
      return "Campus Complaint Update #" + complaintId;
    }
    return message.length() > 80 ? message.substring(0, 80) : message;
  }

  private String buildBody(User recipient, String message, Long complaintId) {
    StringBuilder body = new StringBuilder();
    body.append("Hello ").append(recipient.getFullName()).append(",\n\n");
    body.append(message).append("\n\n");
    if (complaintId != null) {
      String baseUrl = props.notifications() == null ? null : props.notifications().frontendBaseUrl();
      if (baseUrl != null && !baseUrl.isBlank()) {
        body.append("Open complaint: ")
            .append(baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl)
            .append("/complaints/")
            .append(complaintId)
            .append("\n\n");
      }
    }
    body.append("Regards,\nCampus Digital Complaint Management System");
    return body.toString();
  }
}
