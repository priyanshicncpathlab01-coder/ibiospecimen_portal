package com.example.demo.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * A bank account an organization is paid into (Billing › Banking).
 * The full account number / IBAN is stored only encrypted (see BankDataCipher). Alongside it are the last four
 * characters (for the masked display) and a keyed hash (to reject duplicates without decrypting).
 *
 * Columns added after the table first shipped are nullable at the database level so Hibernate's ddl-auto=update can
 * add them to a table that already has rows; the API still requires them (see BankAccountRequest).
 */
@Entity
@Table(
        name = "bank_accounts",
        indexes = @Index(name = "idx_bank_accounts_org", columnList = "organization_id"),
        uniqueConstraints = @UniqueConstraint(
                name = "uk_bank_accounts_org_number_hash",
                columnNames = {"organization_id", "account_number_hash"}))
@Getter
@Setter
@NoArgsConstructor
public class BankAccount {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "organization_id", nullable = false)
    private Organization organization;

    // ---- Beneficiary ----
    // Exact legal name on the account (column kept from the first version)
    @Column(name = "account_holder_name", nullable = false, length = 120)
    private String beneficiaryName;

    @Column(length = 200)
    private String beneficiaryStreet;

    @Column(length = 100)
    private String beneficiaryCity;

    @Column(length = 100)
    private String beneficiaryState;

    @Column(length = 20)
    private String beneficiaryPostalCode;

    // ISO 3166-1 alpha-2
    @Column(length = 2)
    private String beneficiaryCountry;

    // ---- Account ----
    // Null on rows saved before IBAN support; treated as ACCOUNT_NUMBER
    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private AccountNumberType accountNumberType;

    // AES-GCM ciphertext, never the plain number
    @Column(name = "account_number_encrypted", nullable = false, length = 255)
    private String accountNumberEncrypted;

    @Column(name = "account_number_last4", nullable = false, length = 4)
    private String accountNumberLast4;

    // HMAC-SHA256 (hex) of the normalized number, keyed from the encryption key. Null on rows saved before it existed.
    @Column(name = "account_number_hash", length = 64)
    private String accountNumberHash;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private BankAccountType accountType;

    // ---- Bank ----
    @Column(nullable = false, length = 120)
    private String bankName;

    // SWIFT/BIC; required for international transfers (checked in BankAccountService)
    @Column(length = 11)
    private String swiftCode;

    // Indian Financial System Code; required when the bank is in India
    @Column(length = 11)
    private String ifscCode;

    @Column(length = 120)
    private String branchName;

    // Magnetic Ink Character Recognition code of the branch (India): exactly 9 digits. Optional; identifies the branch,
    // not the customer, so it is stored like the IFSC code.
    @Column(length = 9)
    private String micrCode;

    // ---- Bank-issued customer identification (CIF / Customer ID), optional ----
    // AES-GCM ciphertext, never the plain value
    @Column(name = "customer_id_encrypted", length = 255)
    private String customerIdEncrypted;

    // Up to the last four characters, for the masked display only
    @Column(name = "customer_id_last4", length = 4)
    private String customerIdLast4;

    // Bank branch address. Street and country reuse the first version's bank_address / country columns.
    @Column(name = "bank_address", length = 500)
    private String branchStreet;

    @Column(length = 100)
    private String branchCity;

    @Column(length = 100)
    private String branchState;

    @Column(length = 20)
    private String branchPostalCode;

    // ISO 3166-1 alpha-2
    @Column(name = "country", nullable = false, length = 2)
    private String branchCountry;

    // ---- Payment preferences ----
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private PaymentMethod paymentMethod;

    // ISO 4217
    @Column(nullable = false, length = 3)
    private String currency;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private BankAccountStatus status;

    // The account payments go to by default. Exactly one per organization once any account exists.
    @Column(name = "is_primary", nullable = false)
    private boolean primary;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    public void onCreate() {
        this.createdAt = LocalDateTime.now();
        this.updatedAt = this.createdAt;
    }

    @PreUpdate
    public void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }
}
