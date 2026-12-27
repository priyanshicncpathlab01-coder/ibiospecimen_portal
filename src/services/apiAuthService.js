import apiClient from './apiClient';
import { organizationService } from './organizationService';

/**
 * Real authentication service backed by the Spring Boot REST API (see backend/README.md).
 * Sessions are cookie-based: nothing about the session is stored in JavaScript.
 */
export const apiAuthService = {
  /** 201 { user }. The backend also signs the new user in. */
  async signup(payload) {
    const { data } = await apiClient.post('/auth/signup', payload);
    return data;
  },

  /** 200 { user } and a session cookie. */
  async login({ email, password, rememberMe }) {
    const { data } = await apiClient.post('/auth/login', { email, password, rememberMe });
    return data;
  },

  async logout() {
    await apiClient.post('/auth/logout');
  },

  /** After a page reload the session cookie is still there, so the profile is simply fetched again. */
  async restoreSession() {
    return apiAuthService.me();
  },

  async me() {
    const { data } = await apiClient.get('/auth/me');
    return data;
  },

  async forgotPassword({ email }) {
    const { data } = await apiClient.post('/auth/forgot-password', { email });
    return data;
  },

  async resetPassword({ token, password }) {
    const { data } = await apiClient.post('/auth/reset-password', { token, password });
    return data;
  },

  async verifyEmail(token) {
    const { data } = await apiClient.post('/auth/verify-email', { token });
    return data;
  },

  async resendVerificationEmail() {
    const { data } = await apiClient.post('/auth/resend-verification');
    return data;
  },

  getVerificationStatus: () => organizationService.getVerificationStatus(),
};
