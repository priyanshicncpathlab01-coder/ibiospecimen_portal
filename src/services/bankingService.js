import apiClient from './apiClient';
import { API_BASE_URL } from '../config';
import { assertSecureTransport } from '../utils/banking';

/**
 * Bank accounts of the signed-in user's organization (Billing › Banking). The backend takes the organization from the
 * session and returns only the last four characters of an account number. Nothing here is cached or written to
 * browser storage; callers keep results in React state only. Every call refuses to run over plain HTTP
 * (except a localhost development backend).
 */
export const bankingService = {
  /** { configured, accounts: [{ id, beneficiaryName, beneficiaryAddress: { street, city, state, postalCode, country },
   *  accountNumberType, accountNumberLast4, accountType, bankName, swiftCode, ifscCode, branchName, micrCode,
   *  customerIdLast4 (end of the CIF / Customer ID only, or null),
   *  bankBranchAddress: {...}, paymentMethod, currency, status, primary, createdAt, updatedAt }] } */
  async getOverview() {
    assertSecureTransport(API_BASE_URL);
    const { data } = await apiClient.get('/billing/bank-accounts');
    return data;
  },

  /** Returns the created account (status PENDING_VERIFICATION). */
  async createAccount(payload) {
    assertSecureTransport(API_BASE_URL);
    const { data } = await apiClient.post('/billing/bank-accounts', payload);
    return data;
  },

  /** `accountNumber` may be null to keep the stored number. Returns the updated account. */
  async updateAccount(id, payload) {
    assertSecureTransport(API_BASE_URL);
    const { data } = await apiClient.put(`/billing/bank-accounts/${encodeURIComponent(id)}`, payload);
    return data;
  },

  /** The full account number / IBAN. Keep it in component state only, briefly. */
  async revealAccountNumber(id) {
    assertSecureTransport(API_BASE_URL);
    const { data } = await apiClient.post(`/billing/bank-accounts/${encodeURIComponent(id)}/reveal`);
    return data.accountNumber;
  },

  async deleteAccount(id) {
    assertSecureTransport(API_BASE_URL);
    await apiClient.delete(`/billing/bank-accounts/${encodeURIComponent(id)}`);
  },
};
