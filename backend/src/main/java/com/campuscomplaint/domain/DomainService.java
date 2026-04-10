package com.campuscomplaint.domain;

import com.campuscomplaint.common.NotFoundException;
import com.campuscomplaint.complaint.ComplaintRepository;
import com.campuscomplaint.domain.dto.CreateDomainRequest;
import com.campuscomplaint.domain.dto.DomainResponse;
import com.campuscomplaint.domain.dto.UpdateDomainRequest;
import com.campuscomplaint.user.UserRepository;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DomainService {
  private final DomainRepository domains;
  private final ComplaintRepository complaints;
  private final UserRepository users;

  public DomainService(DomainRepository domains, ComplaintRepository complaints, UserRepository users) {
    this.domains = domains;
    this.complaints = complaints;
    this.users = users;
  }

  @Transactional(readOnly = true)
  public List<DomainResponse> listActive() {
    return domains.findByActiveTrueOrderByNameAsc().stream()
        .map(DomainResponse::fromDomain)
        .toList();
  }

  @Transactional(readOnly = true)
  public List<DomainResponse> listAll() {
    return domains.findAllByOrderByNameAsc().stream()
        .map(DomainResponse::fromDomain)
        .toList();
  }

  @Transactional
  public DomainResponse create(CreateDomainRequest req) {
    String normalizedName = normalizeName(req.name());
    if (domains.existsByNameIgnoreCase(normalizedName)) {
      throw new IllegalArgumentException("Domain already exists");
    }
    Domain domain = domains.save(new Domain(normalizedName, normalizeDescription(req.description())));
    return DomainResponse.fromDomain(domain);
  }

  @Transactional
  public DomainResponse update(long id, UpdateDomainRequest req) {
    Domain domain = domains.findById(id).orElseThrow(() -> new NotFoundException("Domain not found"));
    if (req.description() != null) {
      domain.setDescription(normalizeDescription(req.description()));
    }
    if (req.active() != null) {
      domain.setActive(req.active());
    }
    domains.save(domain);
    return DomainResponse.fromDomain(domain);
  }

  @Transactional
  public void delete(long id) {
    Domain domain = domains.findById(id).orElseThrow(() -> new NotFoundException("Domain not found"));
    if (complaints.existsByCategoryIgnoreCase(domain.getName()) || users.existsByDepartmentIgnoreCase(domain.getName())) {
      throw new IllegalArgumentException("Domain is in use. Disable it instead of deleting.");
    }
    domains.delete(domain);
  }

  @Transactional(readOnly = true)
  public String requireActiveDomain(String name) {
    String normalizedName = normalizeName(name);
    Domain domain = domains.findByNameIgnoreCase(normalizedName)
        .orElseThrow(() -> new IllegalArgumentException("Unknown complaint category/domain"));
    if (!domain.isActive()) {
      throw new IllegalArgumentException("Selected domain is currently disabled");
    }
    return domain.getName();
  }

  private String normalizeName(String name) {
    String value = name == null ? "" : name.trim();
    if (value.isBlank()) {
      throw new IllegalArgumentException("Domain name is required");
    }
    if (value.length() > 80) {
      throw new IllegalArgumentException("Domain name is too long");
    }
    return value.substring(0, 1).toUpperCase(Locale.ROOT) + value.substring(1).trim();
  }

  private String normalizeDescription(String description) {
    if (description == null) return null;
    String value = description.trim();
    return value.isBlank() ? null : value;
  }
}
