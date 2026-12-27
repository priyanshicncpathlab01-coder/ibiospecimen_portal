package com.example.demo.dto;

import com.example.demo.entity.AccountNumberType;
import com.example.demo.entity.BankAccount;
import com.example.demo.entity.BankAccountStatus;
import com.example.demo.entity.BankAccountType;
import com.example.demo.entity.PaymentMethod;

import java.time.LocalDateTime;

/**
 * A bank account as read by the Banking page. The full account number is never part of it, only the last four
 * characters; POST /{id}/reveal is the one way to read the full number. Likewise only the end of the CIF / Customer ID
 * (customerIdLast4, null when none was given) is returned; the full value is never sent back.
 */
public record BankAccountResponse(
        Long id,
        String beneficiaryName,
        Address beneficiaryAddress,
        AccountNumberType accountNumberType,
        String accountNumberLast4,
        BankAccountType accountType,
        String bankName,
        String swiftCode,
        String ifscCode,
        String branchName,
        String micrCode,
        String customerIdLast4,
        Address bankBranchAddress,
        PaymentMethod paymentMethod,
        String currency,
        BankAccountStatus status,
        boolean primary,
        LocalDateTime createdAt,
        LocalDateTime updatedAt) {

    /** Any part can be null on rows saved before structured addresses existed. */
    public record Address(String street, String city, String state, String postalCode, String country) {
    }

    public static BankAccountResponse from(BankAccount a) {
        return new BankAccountResponse(
                a.getId(),
                a.getBeneficiaryName(),
                new Address(a.getBeneficiaryStreet(), a.getBeneficiaryCity(), a.getBeneficiaryState(),
                        a.getBeneficiaryPostalCode(), a.getBeneficiaryCountry()),
                a.getAccountNumberType() == null ? AccountNumberType.ACCOUNT_NUMBER : a.getAccountNumberType(),
                a.getAccountNumberLast4(),
                a.getAccountType(),
                a.getBankName(),
                a.getSwiftCode(),
                a.getIfscCode(),
                a.getBranchName(),
                a.getMicrCode(),
                a.getCustomerIdLast4(),
                new Address(a.getBranchStreet(), a.getBranchCity(), a.getBranchState(),
                        a.getBranchPostalCode(), a.getBranchCountry()),
                a.getPaymentMethod(),
                a.getCurrency(),
                a.getStatus(),
                a.isPrimary(),
                a.getCreatedAt(),
                a.getUpdatedAt());
    }
}
