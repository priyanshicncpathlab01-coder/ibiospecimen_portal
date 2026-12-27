package com.example.demo.repository;

import com.example.demo.entity.BankAccount;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface BankAccountRepository extends JpaRepository<BankAccount, Long> {

    List<BankAccount> findByOrganizationIdOrderByCreatedAtAsc(Long organizationId);

    // Lookup is always scoped to the caller's organization, so one company can't reach another's account by id
    Optional<BankAccount> findByIdAndOrganizationId(Long id, Long organizationId);

    long countByOrganizationId(Long organizationId);
}
