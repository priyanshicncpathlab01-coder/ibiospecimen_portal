import apiClient from './apiClient';

/**
 * The signed-in user's own organization. The backend derives the organization from the session,
 * so there is no way to address another organization from here.
 */
export const organizationService = {
  /** { emailVerified, accountStatus, organizationStatus, membershipStatus, accessApproved, rejectionReason } */
  async getVerificationStatus() {
    const { data } = await apiClient.get('/organizations/verification-status');
    return data;
  },

  /** Company details and contacts, or null for accounts created before signup asked for them (404). */
  async getMyProfile() {
    try {
      const { data } = await apiClient.get('/organizations/me/profile');
      return data;
    } catch (error) {
      if (error?.response?.status === 404) return null;
      throw error;
    }
  },

  /** Creates or replaces the company details and contacts; returns the saved profile. */
  async updateMyProfile(payload) {
    const { data } = await apiClient.put('/organizations/me/profile', payload);
    return data;
  },

  async getMyOrganization() {
    const { data } = await apiClient.get('/organizations/me');
    return data;
  },

  /** Organization admins only: everyone who registered with this organization. */
  async listMembers() {
    const { data } = await apiClient.get('/organizations/me/members');
    return data;
  },

  async approveMember(memberId) {
    const { data } = await apiClient.post(`/organizations/me/members/${encodeURIComponent(memberId)}/approve`);
    return data;
  },

  async rejectMember(memberId) {
    const { data } = await apiClient.post(`/organizations/me/members/${encodeURIComponent(memberId)}/reject`);
    return data;
  },
};
