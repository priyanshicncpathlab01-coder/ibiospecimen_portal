package com.example.demo.service;

import com.example.demo.dto.AddressDetails;
import com.example.demo.dto.BankAccountRequest;
import com.example.demo.dto.BankAccountResponse;
import com.example.demo.entity.AccountNumberType;
import com.example.demo.entity.BankAccount;
import com.example.demo.entity.BankAccountType;
import com.example.demo.entity.Organization;
import com.example.demo.entity.PaymentMethod;
import com.example.demo.exception.BankingNotConfiguredException;
import com.example.demo.exception.InvalidFieldException;
import com.example.demo.repository.BankAccountRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import java.util.Base64;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** Plain unit tests (no Spring context or database) for adding a bank account with MICR and CIF / Customer ID. */
class BankAccountServiceTests {

    private static final String TEST_KEY = Base64.getEncoder().encodeToString(new byte[32]);

    private BankAccountRepository repository;
    private BankDataCipher cipher;
    private BankAccountService service;
    private Organization org;

    @BeforeEach
    void setUp() {
        repository = mock(BankAccountRepository.class);
        cipher = new BankDataCipher(TEST_KEY);
        service = new BankAccountService(repository, cipher);
        org = new Organization();
        org.setId(7L);
        when(repository.countByOrganizationId(7L)).thenReturn(0L);
        when(repository.findByOrganizationIdOrderByCreatedAtAsc(7L)).thenReturn(List.of());
        when(repository.saveAndFlush(any(BankAccount.class))).thenAnswer(inv -> {
            BankAccount a = inv.getArgument(0);
            a.setId(1L);
            return a;
        });
    }

    private static AddressDetails address(String country) {
        AddressDetails a = new AddressDetails();
        a.setStreet("1 MG Road");
        a.setCity("Mumbai");
        a.setState("Maharashtra");
        a.setPostalCode("400001");
        a.setCountry(country);
        return a;
    }

    private static BankAccountRequest indianRequest() {
        BankAccountRequest r = new BankAccountRequest();
        r.setBeneficiaryName("Test Labs Pvt Ltd");
        r.setBeneficiaryAddress(address("IN"));
        r.setAccountNumberType(AccountNumberType.ACCOUNT_NUMBER);
        r.setAccountNumber("000123456789");
        r.setAccountType(BankAccountType.CURRENT);
        r.setBankName("Test Bank");
        r.setIfscCode("abcd0123456");
        r.setMicrCode("400002001");
        r.setCustomerId("00098765432");
        r.setBankBranchAddress(address("IN"));
        r.setPaymentMethod(PaymentMethod.BANK_TRANSFER);
        r.setCurrency("INR");
        return r;
    }

    private BankAccount saved() {
        ArgumentCaptor<BankAccount> captor = ArgumentCaptor.forClass(BankAccount.class);
        verify(repository).saveAndFlush(captor.capture());
        return captor.getValue();
    }

    @Test
    void savesEncryptedAccountNumberAndCustomerIdWithLeadingZeros() {
        BankAccountResponse response = service.create(org, indianRequest());
        BankAccount stored = saved();

        assertTrue(stored.getAccountNumberEncrypted().startsWith("v1:"));
        assertFalse(stored.getAccountNumberEncrypted().contains("123456789"));
        assertEquals("000123456789", cipher.decrypt(stored.getAccountNumberEncrypted()));

        assertTrue(stored.getCustomerIdEncrypted().startsWith("v1:"));
        assertFalse(stored.getCustomerIdEncrypted().contains("98765432"));
        assertEquals("00098765432", cipher.decrypt(stored.getCustomerIdEncrypted()));
        assertEquals("5432", stored.getCustomerIdLast4());

        assertEquals("ABCD0123456", stored.getIfscCode());
        assertEquals("400002001", stored.getMicrCode());
        assertEquals("6789", response.accountNumberLast4());
        assertEquals("5432", response.customerIdLast4());
        assertEquals(stored.getOrganization(), org);
    }

    @Test
    void micrAndCustomerIdAreOptional() {
        BankAccountRequest r = indianRequest();
        r.setMicrCode("  ");
        r.setCustomerId(null);
        BankAccountResponse response = service.create(org, r);
        assertNull(saved().getCustomerIdEncrypted());
        assertNull(response.micrCode());
        assertNull(response.customerIdLast4());
    }

    @Test
    void rejectsMicrThatIsNotNineDigits() {
        for (String bad : new String[]{"12345678", "1234567890", "12345678A"}) {
            BankAccountRequest r = indianRequest();
            r.setMicrCode(bad);
            InvalidFieldException e = assertThrows(InvalidFieldException.class, () -> service.create(org, r));
            assertEquals("micrCode", e.getField());
        }
        verify(repository, never()).saveAndFlush(any());
    }

    @Test
    void rejectsInvalidIfsc() {
        BankAccountRequest r = indianRequest();
        r.setIfscCode("ABCD1234567"); // fifth character must be 0
        assertEquals("ifscCode", assertThrows(InvalidFieldException.class, () -> service.create(org, r)).getField());
    }

    @Test
    void requiresIfscForIndianBanks() {
        BankAccountRequest r = indianRequest();
        r.setIfscCode("");
        assertEquals("ifscCode", assertThrows(InvalidFieldException.class, () -> service.create(org, r)).getField());
    }

    @Test
    void indianAccountNumbersMustBeNineToEighteenDigits() {
        for (String bad : new String[]{"12345678", "1234567890123456789", "12345ABC90"}) {
            BankAccountRequest r = indianRequest();
            r.setAccountNumber(bad);
            InvalidFieldException e = assertThrows(InvalidFieldException.class, () -> service.create(org, r));
            assertEquals("accountNumber", e.getField());
            assertFalse(e.getMessage().contains(bad), "error must not echo the account number");
        }
    }

    @Test
    void nonIndianAccountNumbersAreDigitsOnly() {
        BankAccountRequest r = indianRequest();
        r.setBeneficiaryAddress(address("GB"));
        r.setBankBranchAddress(address("GB"));
        r.setIfscCode(null);
        r.setCurrency("GBP");
        r.setAccountNumber("0012");
        service.create(org, r);
        assertEquals("0012", cipher.decrypt(saved().getAccountNumberEncrypted()));

        BankAccountRequest letters = indianRequest();
        letters.setBankBranchAddress(address("GB"));
        letters.setBeneficiaryAddress(address("GB"));
        letters.setIfscCode(null);
        letters.setAccountNumber("AB1234");
        assertEquals("accountNumber", assertThrows(InvalidFieldException.class, () -> service.create(org, letters)).getField());
    }

    @Test
    void rejectsCustomerIdWithSymbols() {
        BankAccountRequest r = indianRequest();
        r.setCustomerId("CIF#123");
        InvalidFieldException e = assertThrows(InvalidFieldException.class, () -> service.create(org, r));
        assertEquals("customerId", e.getField());
        assertFalse(e.getMessage().contains("CIF#123"));
    }

    @Test
    void shortCustomerIdsAreNeverShownInFull() {
        assertEquals("", BankAccountService.visibleEnd("7"));
        assertEquals("2", BankAccountService.visibleEnd("12"));
        assertEquals("34", BankAccountService.visibleEnd("1234"));
        assertEquals("5678", BankAccountService.visibleEnd("12345678"));
    }

    @Test
    void refusesToSaveWithoutEncryptionKey() {
        BankAccountService unconfigured = new BankAccountService(repository, new BankDataCipher(""));
        assertThrows(BankingNotConfiguredException.class, () -> unconfigured.create(org, indianRequest()));
        verify(repository, never()).saveAndFlush(any());
    }
}
