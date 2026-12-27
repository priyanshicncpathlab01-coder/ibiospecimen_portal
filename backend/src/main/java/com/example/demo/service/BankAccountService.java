package com.example.demo.service;

import com.example.demo.dto.AddressDetails;
import com.example.demo.dto.BankAccountRequest;
import com.example.demo.dto.BankAccountResponse;
import com.example.demo.dto.BankingOverviewResponse;
import com.example.demo.entity.AccountNumberType;
import com.example.demo.entity.BankAccount;
import com.example.demo.entity.BankAccountStatus;
import com.example.demo.entity.Organization;
import com.example.demo.entity.PaymentMethod;
import com.example.demo.exception.BankAccountLimitException;
import com.example.demo.exception.BankingNotConfiguredException;
import com.example.demo.exception.DuplicateBankAccountException;
import com.example.demo.exception.InvalidFieldException;
import com.example.demo.repository.BankAccountRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigInteger;
import java.util.Currency;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Bank accounts of one organization (Billing › Banking). Every method takes the organization from the session, never
 * the client. Account numbers are encrypted before they are stored and are never returned or logged in full, except
 * through reveal(), which the owning organization calls explicitly.
 */
@Service
public class BankAccountService {

    static final int MAX_ACCOUNTS = 10;

    // Plain account numbers are digits only (kept as text so leading zeros survive); Indian banks use 9 to 18 digits
    private static final Pattern ACCOUNT_NUMBER = Pattern.compile("^[0-9]{4,34}$");
    private static final Pattern INDIAN_ACCOUNT_NUMBER = Pattern.compile("^[0-9]{9,18}$");
    private static final Pattern MICR = Pattern.compile("^[0-9]{9}$");
    // CIF / Customer ID formats differ between banks, so only the characters are checked; 32 is a storage bound
    private static final Pattern CUSTOMER_ID = Pattern.compile("^[A-Z0-9]{1,32}$");
    private static final Pattern IBAN = Pattern.compile("^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$");
    private static final Pattern IFSC = Pattern.compile("^[A-Z]{4}0[A-Z0-9]{6}$");
    private static final Pattern SWIFT = Pattern.compile("^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$");
    private static final Set<String> COUNTRIES = Set.of(Locale.getISOCountries());

    private final BankAccountRepository accountRepository;
    private final BankDataCipher cipher;

    public BankAccountService(BankAccountRepository accountRepository, BankDataCipher cipher) {
        this.accountRepository = accountRepository;
        this.cipher = cipher;
    }

    /** Oldest first, so the list order stays stable as accounts are added. */
    @Transactional(readOnly = true)
    public BankingOverviewResponse overview(Long organizationId) {
        List<BankAccountResponse> accounts = accountRepository.findByOrganizationIdOrderByCreatedAtAsc(organizationId).stream()
                .map(BankAccountResponse::from)
                .toList();
        return new BankingOverviewResponse(cipher.isConfigured(), accounts);
    }

    @Transactional
    public BankAccountResponse create(Organization org, BankAccountRequest body) {
        requireConfigured();
        long existing = accountRepository.countByOrganizationId(org.getId());
        if (existing >= MAX_ACCOUNTS) {
            throw new BankAccountLimitException("You can store up to " + MAX_ACCOUNTS + " bank accounts. Delete one to add another.");
        }
        String number = normalizeAccountNumber(body.getAccountNumberType(), body.getAccountNumber(), branchCountryOf(body));
        if (number == null) {
            throw new InvalidFieldException("accountNumber", body.getAccountNumberType() == AccountNumberType.IBAN
                    ? "Please enter the IBAN" : "Please enter the account number");
        }
        String customerId = normalizeCustomerId(body.getCustomerId());

        BankAccount account = new BankAccount();
        account.setOrganization(org);
        applyDetails(account, body);
        rejectDuplicate(org.getId(), number, null);
        setAccountNumber(account, body.getAccountNumberType(), number);
        if (customerId != null) {
            setCustomerId(account, customerId);
        }
        account.setStatus(BankAccountStatus.PENDING_VERIFICATION);
        // The first account is always the default one
        boolean primary = existing == 0 || body.isPrimary();
        if (primary) {
            clearPrimary(org.getId(), null);
        }
        account.setPrimary(primary);
        return BankAccountResponse.from(persist(account));
    }

    /** Empty if the account doesn't exist or belongs to another organization (the caller answers 404 for both). */
    @Transactional
    public Optional<BankAccountResponse> update(Long organizationId, Long accountId, BankAccountRequest body) {
        requireConfigured();
        return accountRepository.findByIdAndOrganizationId(accountId, organizationId).map(account -> {
            AccountNumberType oldType = account.getAccountNumberType() == null
                    ? AccountNumberType.ACCOUNT_NUMBER : account.getAccountNumberType();
            String newNumber = normalizeAccountNumber(body.getAccountNumberType(), body.getAccountNumber(), branchCountryOf(body));
            // Empty keeps the stored CIF / Customer ID, like the account number
            String newCustomerId = normalizeCustomerId(body.getCustomerId());
            if (newNumber == null && body.getAccountNumberType() != oldType) {
                // The stored number was checked against the old type, so a type change needs the number again
                throw new InvalidFieldException("accountNumber", body.getAccountNumberType() == AccountNumberType.IBAN
                        ? "Enter the IBAN to switch this account to IBAN" : "Enter the account number to switch from IBAN");
            }
            // What identifies where money goes decides whether the account needs re-verifying
            String before = payeeFingerprint(account);

            applyDetails(account, body);
            if (newNumber != null) {
                rejectDuplicate(organizationId, newNumber, account.getId());
                setAccountNumber(account, body.getAccountNumberType(), newNumber);
            }
            if (newCustomerId != null) {
                setCustomerId(account, newCustomerId);
            }
            if (!before.equals(payeeFingerprint(account))) {
                account.setStatus(BankAccountStatus.PENDING_VERIFICATION);
            }

            // An account can be made primary here; to move primary away, mark another account as primary instead
            if (body.isPrimary() && !account.isPrimary()) {
                clearPrimary(organizationId, account.getId());
                account.setPrimary(true);
            }
            return BankAccountResponse.from(persist(account));
        });
    }

    /** The full account number / IBAN, for the owning organization only. Empty if not found or not theirs. */
    @Transactional(readOnly = true)
    public Optional<String> reveal(Long organizationId, Long accountId) {
        requireConfigured();
        return accountRepository.findByIdAndOrganizationId(accountId, organizationId)
                .map(account -> cipher.decrypt(account.getAccountNumberEncrypted()));
    }

    /** False if the account doesn't exist or belongs to another organization. Promotes the oldest remaining account if needed. */
    @Transactional
    public boolean delete(Long organizationId, Long accountId) {
        Optional<BankAccount> found = accountRepository.findByIdAndOrganizationId(accountId, organizationId);
        if (found.isEmpty()) {
            return false;
        }
        BankAccount account = found.get();
        boolean wasPrimary = account.isPrimary();
        accountRepository.delete(account);
        accountRepository.flush();
        if (wasPrimary) {
            accountRepository.findByOrganizationIdOrderByCreatedAtAsc(organizationId).stream().findFirst()
                    .ifPresent(next -> next.setPrimary(true));
        }
        return true;
    }

    private void applyDetails(BankAccount account, BankAccountRequest body) {
        AddressDetails beneficiary = body.getBeneficiaryAddress();
        AddressDetails branch = body.getBankBranchAddress();
        String beneficiaryCountry = country("beneficiaryAddress.country", beneficiary.getCountry());
        String branchCountry = country("bankBranchAddress.country", branch.getCountry());

        String currency = body.getCurrency().trim().toUpperCase(Locale.ROOT);
        try {
            Currency.getInstance(currency);
        } catch (IllegalArgumentException e) {
            throw new InvalidFieldException("currency", "Please choose a currency");
        }

        String swift = normalizeCode(body.getSwiftCode());
        if (swift != null && (!SWIFT.matcher(swift).matches() || !COUNTRIES.contains(swift.substring(4, 6)))) {
            throw new InvalidFieldException("swiftCode", "Enter a valid 8 or 11-character SWIFT/BIC code");
        }
        if (swift == null && isInternational(body.getPaymentMethod(), beneficiaryCountry, branchCountry)) {
            throw new InvalidFieldException("swiftCode", "SWIFT/BIC code is required for international bank transfers");
        }

        String ifsc = normalizeCode(body.getIfscCode());
        if (ifsc != null && !IFSC.matcher(ifsc).matches()) {
            throw new InvalidFieldException("ifscCode", "Enter a valid 11-character IFSC code (e.g. ABCD0123456)");
        }
        if (ifsc == null && "IN".equals(branchCountry)) {
            throw new InvalidFieldException("ifscCode", "IFSC code is required for banks in India");
        }

        String micr = normalizeCode(body.getMicrCode());
        if (micr != null && !MICR.matcher(micr).matches()) {
            throw new InvalidFieldException("micrCode", "MICR code must be exactly 9 digits");
        }

        account.setBeneficiaryName(body.getBeneficiaryName().trim());
        account.setBeneficiaryStreet(beneficiary.getStreet().trim());
        account.setBeneficiaryCity(beneficiary.getCity().trim());
        account.setBeneficiaryState(beneficiary.getState().trim());
        account.setBeneficiaryPostalCode(beneficiary.getPostalCode().trim());
        account.setBeneficiaryCountry(beneficiaryCountry);

        account.setAccountType(body.getAccountType());
        account.setBankName(body.getBankName().trim());
        account.setSwiftCode(swift);
        account.setIfscCode(ifsc);
        account.setBranchName(trimToNull(body.getBranchName()));
        account.setMicrCode(micr);
        account.setBranchStreet(branch.getStreet().trim());
        account.setBranchCity(branch.getCity().trim());
        account.setBranchState(branch.getState().trim());
        account.setBranchPostalCode(branch.getPostalCode().trim());
        account.setBranchCountry(branchCountry);

        account.setPaymentMethod(body.getPaymentMethod());
        account.setCurrency(currency);
    }

    /** International when sent by wire, or when the beneficiary lives in a different country than the bank. */
    static boolean isInternational(PaymentMethod method, String beneficiaryCountry, String branchCountry) {
        return method == PaymentMethod.INTERNATIONAL_WIRE || !beneficiaryCountry.equals(branchCountry);
    }

    private void setAccountNumber(BankAccount account, AccountNumberType type, String number) {
        account.setAccountNumberType(type);
        account.setAccountNumberEncrypted(cipher.encrypt(number));
        account.setAccountNumberLast4(number.substring(number.length() - 4));
        account.setAccountNumberHash(cipher.fingerprint(number));
    }

    /** Encrypted with the same AES-256-GCM key as account numbers; only the end is kept in clear for the masked display. */
    private void setCustomerId(BankAccount account, String customerId) {
        account.setCustomerIdEncrypted(cipher.encrypt(customerId));
        account.setCustomerIdLast4(visibleEnd(customerId));
    }

    /**
     * The last four characters, but never more than half of the value, so a short Customer ID is not shown in full.
     * Empty for a single character.
     */
    static String visibleEnd(String value) {
        int from = Math.max(value.length() - 4, (value.length() + 1) / 2);
        return value.substring(from);
    }

    /** Another account of this organization with the same number? Rows saved before hashing existed are decrypted once and backfilled. */
    private void rejectDuplicate(Long organizationId, String number, Long exceptId) {
        String hash = cipher.fingerprint(number);
        List<BankAccount> accounts = accountRepository.findByOrganizationIdOrderByCreatedAtAsc(organizationId);
        Set<String> seen = new HashSet<>();
        accounts.stream().map(BankAccount::getAccountNumberHash).filter(Objects::nonNull).forEach(seen::add);
        for (BankAccount other : accounts) {
            String otherHash = other.getAccountNumberHash();
            if (otherHash == null) {
                otherHash = cipher.fingerprint(cipher.decrypt(other.getAccountNumberEncrypted()));
                // Backfill unless an older duplicate already holds this hash (the unique key would reject it)
                if (seen.add(otherHash)) {
                    other.setAccountNumberHash(otherHash);
                }
            }
            if (!other.getId().equals(exceptId) && hash.equals(otherHash)) {
                throw new DuplicateBankAccountException();
            }
        }
    }

    /** saveAndFlush so @PreUpdate runs before the response is built and the unique key catches concurrent double submits. */
    private BankAccount persist(BankAccount account) {
        try {
            return accountRepository.saveAndFlush(account);
        } catch (DataIntegrityViolationException e) {
            // The database message would include the hash; never pass it on
            throw new DuplicateBankAccountException();
        }
    }

    private void clearPrimary(Long organizationId, Long exceptId) {
        accountRepository.findByOrganizationIdOrderByCreatedAtAsc(organizationId).stream()
                .filter(a -> a.isPrimary() && !a.getId().equals(exceptId))
                .forEach(a -> a.setPrimary(false));
    }

    private void requireConfigured() {
        if (!cipher.isConfigured()) {
            throw new BankingNotConfiguredException();
        }
    }

    private static String payeeFingerprint(BankAccount a) {
        return String.join("|", a.getBeneficiaryName(), a.getAccountNumberEncrypted(),
                Objects.toString(a.getSwiftCode(), ""), Objects.toString(a.getIfscCode(), ""),
                a.getBankName(), a.getBranchCountry());
    }

    private static String country(String field, String raw) {
        String value = raw.trim().toUpperCase(Locale.ROOT);
        if (!COUNTRIES.contains(value)) {
            throw new InvalidFieldException(field, "Please choose a country");
        }
        return value;
    }

    /**
     * Null when blank. Strips spaces and hyphens; messages never repeat the number. Plain account numbers are digits only,
     * 9 to 18 of them when the bank is in India (branchCountry, already upper case; may be null or invalid here, in which
     * case applyDetails rejects it).
     */
    static String normalizeAccountNumber(AccountNumberType type, String raw, String branchCountry) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String value = raw.replaceAll("[\\s-]", "").toUpperCase(Locale.ROOT);
        if (type == AccountNumberType.IBAN) {
            if (!IBAN.matcher(value).matches() || !COUNTRIES.contains(value.substring(0, 2)) || !ibanChecksumValid(value)) {
                throw new InvalidFieldException("accountNumber", "Enter a valid IBAN (check for typos)");
            }
        } else if ("IN".equals(branchCountry)) {
            if (!INDIAN_ACCOUNT_NUMBER.matcher(value).matches()) {
                throw new InvalidFieldException("accountNumber", "Indian bank account numbers must be 9 to 18 digits");
            }
        } else if (!ACCOUNT_NUMBER.matcher(value).matches()) {
            throw new InvalidFieldException("accountNumber", "Account number must be 4 to 34 digits");
        }
        return value;
    }

    /** Null when blank. Spaces and hyphens are stripped, letters upper-cased, leading zeros kept. Never echoes the value. */
    static String normalizeCustomerId(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String value = raw.replaceAll("[\\s-]", "").toUpperCase(Locale.ROOT);
        if (!CUSTOMER_ID.matcher(value).matches()) {
            throw new InvalidFieldException("customerId", "CIF / Customer ID can contain only letters and digits (up to 32)");
        }
        return value;
    }

    private static String branchCountryOf(BankAccountRequest body) {
        AddressDetails branch = body.getBankBranchAddress();
        return branch == null || branch.getCountry() == null ? null : branch.getCountry().trim().toUpperCase(Locale.ROOT);
    }

    /** ISO 13616 mod-97 check: move the first four characters to the end, turn letters into numbers, remainder must be 1. */
    static boolean ibanChecksumValid(String iban) {
        String rearranged = iban.substring(4) + iban.substring(0, 4);
        StringBuilder digits = new StringBuilder();
        for (char c : rearranged.toCharArray()) {
            digits.append(Character.isDigit(c) ? String.valueOf(c) : String.valueOf(c - 'A' + 10));
        }
        return new BigInteger(digits.toString()).mod(BigInteger.valueOf(97)).intValue() == 1;
    }

    private static String normalizeCode(String raw) {
        String value = trimToNull(raw);
        return value == null ? null : value.replaceAll("\\s", "").toUpperCase(Locale.ROOT);
    }

    private static String trimToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
