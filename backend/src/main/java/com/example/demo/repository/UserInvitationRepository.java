package com.example.demo.repository;

import com.example.demo.entity.InvitationStatus;
import com.example.demo.entity.UserInvitation;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import java.util.List;
import java.util.Optional;

public interface UserInvitationRepository extends JpaRepository<UserInvitation, Long> {

    List<UserInvitation> findByOrganizationIdOrderByCreatedAtDesc(Long organizationId);

    // Always scoped to the caller's organization, so one company can't reach another's invitations by id
    Optional<UserInvitation> findByIdAndOrganizationId(Long id, Long organizationId);

    List<UserInvitation> findByOrganizationIdAndEmailAndStatus(Long organizationId, String email, InvitationStatus status);

    @EntityGraph(attributePaths = "organization")
    Optional<UserInvitation> findByTokenHash(String tokenHash);

    // Row lock while accepting, so two clicks on the same link can't both create an account. No join fetch here:
    // PostgreSQL rejects FOR UPDATE across an outer join; the organization loads lazily in the same transaction.
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<UserInvitation> findWithLockByTokenHash(String tokenHash);
}
