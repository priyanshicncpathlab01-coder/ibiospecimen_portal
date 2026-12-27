import apiClient from './apiClient';

/**
 * Site Profile of the signed-in person. The backend picks the account from the session, never from these requests,
 * so a user can only read and update their own profile.
 */
export const siteProfileService = {
  /** { email, firstName, lastName, jobTitle, phoneNumber, country, businessRole, timeZone }; unsaved fields are null. */
  async getMyProfile() {
    const { data } = await apiClient.get('/auth/profile');
    return data;
  },

  /** payload: { firstName, lastName, jobTitle, phoneNumber, country, businessRole, timeZone } → the saved profile. */
  async updateMyProfile(payload) {
    const { data } = await apiClient.put('/auth/profile', payload);
    return data;
  },
};
