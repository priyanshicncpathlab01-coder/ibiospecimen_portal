import apiClient from './apiClient';

/**
 * Specimen requests of the signed-in user's organization. The backend takes the organization from the
 * session, so these calls can only ever see or change this company's requests.
 */
export const requestService = {
  /**
   * All requests, newest first: [{ id, requestNumber, requestCode, specimenType, specimenTypeOther, quantity, unitPrice,
   * notes, status, createdAt, updatedAt, collectionRequirements, collectionLineItems }]. collectionLineItems is the
   * line-item form ({ requestCode, createdAt, createdByEmail, lineItems: [{ lineItem, productType, description, quantity,
   * unitPrice, lineTotal }], grandTotal }) or null; collectionRequirements is a record saved with the earlier six-section
   * form (same shape as getCollectionRequirements below) or null.
   */
  async listRequests() {
    const { data } = await apiClient.get('/requests');
    return data;
  },

  /** { specimenType, specimenTypeOther?, quantity, unitPrice? (USD), notes? } → the created request (status PENDING). */
  async createRequest(payload) {
    const { data } = await apiClient.post('/requests', payload);
    return data;
  },

  /** Only PENDING requests can be cancelled (409 otherwise). Returns the updated request. */
  async cancelRequest(id) {
    const { data } = await apiClient.post(`/requests/${encodeURIComponent(id)}/cancel`);
    return data;
  },

  /**
   * Collection requirements of one request, or null if none have been saved yet (204).
   * Shape: { requestId, version, updatedByEmail, createdAt, updatedAt, patient, specimen, data, shipping, instructions, terms }
   */
  async getCollectionRequirements(id) {
    const { status, data } = await apiClient.get(`/requests/${encodeURIComponent(id)}/collection-requirements`);
    return status === 204 || !data ? null : data;
  },

  /**
   * Reserves a unique three-digit Request ID (100–999) for the signed-in user: { requestCode, expiresAt }.
   * The backend picks and locks the ID in PostgreSQL; 409 when every ID is used or reserved.
   */
  async generateRequestId() {
    const { data } = await apiClient.post('/requests/request-ids');
    return data;
  },

  /**
   * Request › Collection Requirements: creates a new request under `payload.requestCode` (from generateRequestId)
   * together with its line items, in one transaction: { requestCode, lineItems: [{ lineItem, productType, description,
   * quantity, unitPrice, lineTotal }], grandTotal } (see utils/collectionLineItems toPayload). The server recalculates
   * and checks every total. Returns the saved copy with requestId, server totals and grandTotal.
   */
  async createRequestWithCollectionRequirements(payload) {
    const { data } = await apiClient.post('/requests/collection-requirements', payload);
    return data;
  },

  /** First save for a request. 409 if the request already has requirements. */
  async createCollectionRequirements(id, payload) {
    const { data } = await apiClient.post(`/requests/${encodeURIComponent(id)}/collection-requirements`, payload);
    return data;
  },

  /** `payload.version` must be the version that was loaded; 409 if someone saved in between. */
  async updateCollectionRequirements(id, payload) {
    const { data } = await apiClient.put(`/requests/${encodeURIComponent(id)}/collection-requirements`, payload);
    return data;
  },
};
