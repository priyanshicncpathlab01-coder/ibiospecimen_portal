package com.example.demo.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** A named contact person for an organization. At most one per role; empty optional roles have no row. */
@Entity
@Table(
        name = "organization_contacts",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_organization_contacts_org_role",
                columnNames = {"organization_id", "role"}))
@Getter
@Setter
@NoArgsConstructor
public class OrganizationContact {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "organization_id", nullable = false)
    private Organization organization;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private ContactRole role;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(nullable = false, length = 254)
    private String email;
}
