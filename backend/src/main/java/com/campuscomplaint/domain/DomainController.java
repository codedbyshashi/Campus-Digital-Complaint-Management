package com.campuscomplaint.domain;

import com.campuscomplaint.domain.dto.DomainResponse;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/domains")
public class DomainController {
  private final DomainService domainService;

  public DomainController(DomainService domainService) {
    this.domainService = domainService;
  }

  @GetMapping
  public List<DomainResponse> listActive() {
    return domainService.listActive();
  }
}
