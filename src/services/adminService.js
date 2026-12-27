import apiClient from './apiClient';

/**
 * Organization verification workflow for platform administrators.
 * The backend MUST check the caller's role on every one of these endpoints;
 * the frontend route guard only hides the screen.
 */
export const adminService = {
  async listOrganizations({ status = 'PENDING,UNDER_REVIEW' } = {}) {
    const { data } = await apiClient.get('/admin/organizations', { params: { status } });
    return Array.isArray(data) ? data : data?.content ?? [];
  },

  async approveOrganization(id, { note } = {}) {
    const { data } = await apiClient.post(`/admin/organizations/${encodeURIComponent(id)}/approve`, { note });
    return data;
  },

  async rejectOrganization(id, { reason }) {
    const { data } = await apiClient.post(`/admin/organizations/${encodeURIComponent(id)}/reject`, { reason });
    return data;
  },
};
