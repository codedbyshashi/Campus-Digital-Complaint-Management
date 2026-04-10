package com.campuscomplaint.domain;

import java.util.List;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

@Component
public class DomainBootstrapInitializer implements CommandLineRunner {
  private static final List<String> DEFAULT_DOMAINS = List.of(
      "Hostel",
      "Lab",
      "Classroom",
      "Infrastructure",
      "Academic",
      "University",
      "Cafeteria",
      "Security",
      "Others"
  );

  private final DomainRepository domains;

  public DomainBootstrapInitializer(DomainRepository domains) {
    this.domains = domains;
  }

  @Override
  public void run(String... args) {
    for (String name : DEFAULT_DOMAINS) {
      domains.findByNameIgnoreCase(name).orElseGet(() -> domains.save(new Domain(name, null)));
    }
  }
}
