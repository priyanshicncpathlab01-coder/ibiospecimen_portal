import apiClient from './apiClient';

/** Legal entities with billing addresses (Billing › Legal Entities); organization taken from the session. */
export const legalEntityService = {
  async list() {
    const { data } = await apiClient.get('/billing/legal-entities');
    return Array.isArray(data) ? data : [];
  },

  async create(payload) {
    const { data } = await apiClient.post('/billing/legal-entities', payload);
    return data;
  },

  async update(id, payload) {
    const { data } = await apiClient.put(`/billing/legal-entities/${encodeURIComponent(id)}`, payload);
    return data;
  },

  async remove(id) {
    await apiClient.delete(`/billing/legal-entities/${encodeURIComponent(id)}`);
  },
};
