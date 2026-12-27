import apiClient from './apiClient';

const base = (id) => `/proposals/${encodeURIComponent(id)}`;

/**
 * Proposals of the signed-in user's organization (Proposal tab). The backend takes the organization from the session,
 * recalculates every amount and re-validates every field; nothing here is cached or written to browser storage.
 */
export const proposalService = {
  /** [{ id, status, proposalType, currency, totalAmount, lineItemCount, firstLineItemTitle, updatedAt, submittedAt }] */
  async list() {
    const { data } = await apiClient.get('/proposals');
    return Array.isArray(data) ? data : [];
  },

  /** { transactionFeePercent, currencies, taxCategories, shippingAddresses, legalEntities, attachmentRules } */
  async getOptions() {
    const { data } = await apiClient.get('/proposals/options');
    return data;
  },

  async get(id) {
    const { data } = await apiClient.get(base(id));
    return data;
  },

  /** Creates a DRAFT. */
  async create(payload) {
    const { data } = await apiClient.post('/proposals', payload);
    return data;
  },

  /** Saves a DRAFT (409 once submitted). */
  async update(id, payload) {
    const { data } = await apiClient.put(base(id), payload);
    return data;
  },

  /** Saves and submits in one call; the server checks every mandatory field. */
  async submit(id, payload) {
    const { data } = await apiClient.post(`${base(id)}/submit`, payload);
    return data;
  },

  /** Uploads one file. `onProgress(percent)` follows the upload. */
  async uploadAttachment(id, file, { icfTemplate, confirmNoIdentifiableData }, onProgress) {
    const form = new FormData();
    form.append('file', file);
    form.append('icfTemplate', String(Boolean(icfTemplate)));
    form.append('confirmNoIdentifiableData', String(Boolean(confirmNoIdentifiableData)));
    const { data } = await apiClient.post(`${base(id)}/attachments`, form, {
      // Large files on a slow connection take longer than the client's default timeout
      timeout: 5 * 60 * 1000,
      onUploadProgress: (event) => {
        if (event.total) onProgress?.(Math.round((event.loaded / event.total) * 100));
      },
    });
    return data;
  },

  async setAttachmentIcf(id, fileId, icfTemplate) {
    const { data } = await apiClient.patch(`${base(id)}/attachments/${encodeURIComponent(fileId)}`, { icfTemplate });
    return data;
  },

  async deleteAttachment(id, fileId) {
    await apiClient.delete(`${base(id)}/attachments/${encodeURIComponent(fileId)}`);
  },

  /** Downloads through the authenticated session and saves it under its original name. */
  async downloadAttachment(id, file) {
    const { data } = await apiClient.get(`${base(id)}/attachments/${encodeURIComponent(file.id)}`, {
      responseType: 'blob',
      timeout: 5 * 60 * 1000,
    });
    const url = URL.createObjectURL(data);
    try {
      const link = document.createElement('a');
      link.href = url;
      link.download = file.fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } finally {
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  },
};
