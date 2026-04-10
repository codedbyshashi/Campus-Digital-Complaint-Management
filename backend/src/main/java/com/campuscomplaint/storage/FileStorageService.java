package com.campuscomplaint.storage;

import com.campuscomplaint.config.AppProperties;
import com.campuscomplaint.common.NotFoundException;
import java.io.IOException;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.Instant;
import java.util.Locale;
import java.util.UUID;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

@Service
public class FileStorageService {
  private final Path rootDir;

  public FileStorageService(AppProperties props) {
    this.rootDir = Paths.get(props.storage().uploadDir()).toAbsolutePath().normalize();
  }

  public StoredFile storeProof(long complaintId, MultipartFile file) {
    return storeComplaintMedia("proofs", complaintId, file, "Proof file is required");
  }

  public StoredFile storeCommentAttachment(long complaintId, MultipartFile file) {
    return storeComplaintMedia("comments", complaintId, file, "Attachment file is required");
  }

  public StoredFile storeEvidence(long complaintId, MultipartFile file) {
    return storeComplaintMedia("evidence", complaintId, file, "Evidence file is required");
  }

  private StoredFile storeComplaintMedia(String group, long complaintId, MultipartFile file, String emptyMessage) {
    if (file == null || file.isEmpty()) {
      throw new IllegalArgumentException(emptyMessage);
    }
    String contentType = file.getContentType();
    if (contentType == null || (!contentType.startsWith("image/") && !contentType.startsWith("video/"))) {
      throw new IllegalArgumentException("Uploaded file must be an image or video");
    }

    String originalName = file.getOriginalFilename() == null ? "file" : file.getOriginalFilename();
    String ext = extensionOf(originalName);
    String safeBase = safeBaseName(originalName);
    String filename = Instant.now().toEpochMilli() + "_" + UUID.randomUUID() + "_" + safeBase + ext;

    Path dir = rootDir.resolve(group).resolve(String.valueOf(complaintId)).normalize();
    Path dest = dir.resolve(filename).normalize();
    if (!dest.startsWith(dir)) {
      throw new IllegalArgumentException("Invalid file path");
    }

    try {
      Files.createDirectories(dir);
      file.transferTo(dest);
    } catch (IOException e) {
      throw new RuntimeException("Failed to store file", e);
    }

    String relative = rootDir.relativize(dest).toString().replace('\\', '/');
    return new StoredFile(relative, contentType, originalName, file.getSize());
  }

  public Resource loadAsResource(String relativePath) {
    Path file = rootDir.resolve(relativePath).normalize();
    if (!file.startsWith(rootDir)) {
      throw new IllegalArgumentException("Invalid file path");
    }
    try {
      Resource resource = new UrlResource(file.toUri());
      if (!resource.exists() || !resource.isReadable()) {
        throw new NotFoundException("File not found");
      }
      return resource;
    } catch (MalformedURLException e) {
      throw new IllegalArgumentException("Invalid file path", e);
    }
  }

  private String extensionOf(String name) {
    int idx = name.lastIndexOf('.');
    if (idx <= 0 || idx == name.length() - 1) return "";
    String ext = name.substring(idx).toLowerCase(Locale.ROOT);
    if (ext.length() > 10) return "";
    return ext;
  }

  private String safeBaseName(String name) {
    String base = name.replace('\\', '/');
    int idx = base.lastIndexOf('/');
    if (idx >= 0) base = base.substring(idx + 1);
    base = base.replaceAll("[^a-zA-Z0-9._-]", "_");
    if (base.length() > 60) base = base.substring(0, 60);
    if (base.isBlank()) base = "file";
    return base;
  }
}
