import axios from 'axios';

/**
 * Organization signup API (Spring Boot: OrganizationController).
 * Uses its own client: these endpoints are public and stateless, so no session cookie or CSRF token is involved.
 */
const organizationApi = axios.create({
  baseURL: 'http://localhost:8080/api/organizations',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

/** GET /check-email?email=... → true if no account uses this email yet. */
export async function checkEmailAvailable(email) {
  const { data } = await organizationApi.get('/check-email', { params: { email: email.trim().toLowerCase() } });
  return data?.available === true;
}

/** POST /signup with all 3 steps in one body → 201 with the saved organization (no password). */
export async function signupOrganization(formData) {
  const { data } = await organizationApi.post('/signup', formData);
  return data;
}
