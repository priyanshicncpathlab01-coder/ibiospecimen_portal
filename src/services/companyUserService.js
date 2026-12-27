import apiClient from './apiClient';

/**
 * Billing › Manage Users. The backend takes the company and the caller's role from the session, never from these
 * requests, and enforces who may do what; the UI only hides what the caller can't use.
 */
export const companyUserService = {
  /** { canManage, emailConfigured, currentUserEmail, users: [{ id, owner, fullName, email, role, invitationStatus,
   *  accountStatus, joinedAt }] } */
  async getUsers() {
    const { data } = await apiClient.get('/company/users');
    return data;
  },

  /** Invitation history, newest first: [{ id, email, fullName, role, personalMessage, status, expiresAt, lastSentAt,
   *  sendCount, invitedByEmail, createdAt, acceptedAt }] */
  async getInvitations() {
    const { data } = await apiClient.get('/company/invitations');
    return Array.isArray(data) ? data : [];
  },

  /** Resolves once the invitation email has been handed to the mail server. */
  async invite(payload) {
    const { data } = await apiClient.post('/company/invitations', payload);
    return data;
  },

  async resendInvitation(id) {
    const { data } = await apiClient.post(`/company/invitations/${encodeURIComponent(id)}/resend`);
    return data;
  },

  async updateRole(id, role) {
    const { data } = await apiClient.patch(`/company/users/${encodeURIComponent(id)}/role`, { role });
    return data;
  },

  /** status: 'ACTIVE' | 'INACTIVE' */
  async updateStatus(id, status) {
    const { data } = await apiClient.patch(`/company/users/${encodeURIComponent(id)}/status`, { status });
    return data;
  },

  // ---- Public: used by the invitee on the accept-invitation page (no session) ----

  /** { organizationName, email, fullName, role, expiresAt } */
  async previewInvitation(token) {
    const { data } = await apiClient.post('/company/invitations/preview', { token });
    return data;
  },

  async acceptInvitation(payload) {
    const { data } = await apiClient.post('/company/invitations/accept', payload);
    return data;
  },
};


