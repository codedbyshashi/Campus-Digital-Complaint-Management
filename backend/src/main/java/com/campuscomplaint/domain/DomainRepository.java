package com.campuscomplaint.domain;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DomainRepository extends JpaRepository<Domain, Long> {
  List<Domain> findByActiveTrueOrderByNameAsc();

  List<Domain> findAllByOrderByNameAsc();

  Optional<Domain> findByNameIgnoreCase(String name);

  boolean existsByNameIgnoreCase(String name);
}
