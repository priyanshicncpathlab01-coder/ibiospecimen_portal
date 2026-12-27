package com.example.demo.dto;

import com.example.demo.entity.AccountNumberType;
import com.example.demo.entity.BankAccountType;
import com.example.demo.entity.PaymentMethod;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

/**
 * Body of POST and PUT /api/billing/bank-accounts. Organization and verification status are never taken from the client.
 * Messages never echo the submitted value, so banking details can't leak through error responses.
 */
@Getter
@Setter
public class BankAccountRequest {

    // ---- Beneficiary ----
    @NotBlank(message = "Please enter the beneficiary's full legal name")
    @Size(max = 120, message = "Keep this under 120 characters")
    private String beneficiaryName;

    @Valid
    @NotNull(message = "Please enter the beneficiary address")
    private AddressDetails beneficiaryAddress;

    // ---- Account ----
    @NotNull(message = "Please choose Account Number or IBAN")
    private AccountNumberType accountNumberType;

    // Required on create. On update, leave empty to keep the stored number (checked in BankAccountService).
    // Spaces and hyphens are allowed here and stripped before validation and storage.
    @Size(max = 64, message = "This is too long")
    private String accountNumber;

    @NotNull(message = "Please choose an account type")
    private BankAccountType accountType;

    // ---- Bank ----
    @NotBlank(message = "Please enter the bank name")
    @Size(max = 120, message = "Keep this under 120 characters")
    private String bankName;

    // Required for international transfers (checked in BankAccountService)
    @Size(max = 20, message = "SWIFT/BIC code is too long")
    private String swiftCode;

    // Required when the bank is in India (checked in BankAccountService)
    @Size(max = 20, message = "IFSC code is too long")
    private String ifscCode;

    @Size(max = 120, message = "Keep this under 120 characters")
    private String branchName;

    // Optional; exactly 9 digits when given (checked in BankAccountService)
    @Size(max = 20, message = "MICR code must be exactly 9 digits")
    private String micrCode;

    // Optional CIF / Customer ID issued by the bank. Formats vary by bank, so only letters and digits are checked
    // (in BankAccountService). On update, leave empty to keep the stored value.
    @Size(max = 64, message = "This is too long")
    private String customerId;

    @Valid
    @NotNull(message = "Please enter the bank branch address")
    private AddressDetails bankBranchAddress;

    // ---- Payment preferences ----
    @NotNull(message = "Please choose a payment method")
    private PaymentMethod paymentMethod;

    @NotBlank(message = "Please choose a currency")
    @Pattern(regexp = "^[A-Za-z]{3}$", message = "Please choose a currency")
    private String currency;

    // Make this the default account for payments
    private boolean primary;
}
