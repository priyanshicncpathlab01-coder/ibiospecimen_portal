/**
 * ============================  DEMO MODE ONLY  ============================
 * An in-browser stand-in for the backend so the UI can be exercised without
 * a server. It is NOT secure and must never be used for real accounts:
 *  - "accounts" live in this tab's sessionStorage and vanish when it closes;
 *  - the SHA-256 hash below only avoids keeping a plain-text password around
 *    in the demo — real password hashing (BCrypt/Argon2) belongs in the backend;
 *  - email verification and organization approval are simulated by explicit,
 *    clearly labelled demo controls.
 * It still rejects wrong credentials: logging in requires an account that was
 * created through the signup flow in this tab.
 * ==========================================================================
 */

const USERS_KEY = 'demo.users';
const SESSION_KEY = 'demo.session';
const RESEND_LIMIT_MS = 60_000;

function read(key, fallback) {
  try {
    return JSON.parse(sessionStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage unavailable (private mode etc.) — the demo simply won't persist.
  }
}

const delay = (ms = 600) => new Promise((resolve) => setTimeout(resolve, ms));

function demoError(status, message, headers = {}) {
  const error = new Error(message);
  error.response = { status, data: { message }, headers };
  return error;
}

function randomId() {
  return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

async function hashPassword(password, salt) {
  const bytes = new TextEncoder().encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

const getUsers = () => read(USERS_KEY, []);
const saveUsers = (users) => write(USERS_KEY, users);

function updateUser(id, changes) {
  const users = getUsers().map((u) => (u.id === id ? { ...u, ...changes } : u));
  saveUsers(users);
  return users.find((u) => u.id === id);
}

function verificationStatusOf(user) {
  return {
    emailVerified: user.emailVerified,
    organizationStatus: user.organizationStatus,
    accessApproved: user.emailVerified && user.organizationStatus === 'APPROVED',
    rejectionReason: user.rejectionReason ?? null,
  };
}

function toPublicUser(user) {
  // eslint-disable-next-line no-unused-vars
  const { passwordHash, salt, lastVerificationSentAt, ...rest } = user;
  return { ...rest, ...verificationStatusOf(user) };
}

function currentUserOrThrow() {
  const session = read(SESSION_KEY, null);
  const user = session && getUsers().find((u) => u.id === session.userId);
  if (!user) throw demoError(401, 'Not authenticated.');
  return user;
}

export const demoAuthService = {
  async signup(payload) {
    await delay();
    const email = payload.email.trim().toLowerCase();
    if (getUsers().some((u) => u.email === email)) {
      throw demoError(409, 'An account with this email already exists. Try signing in instead.');
    }
    const salt = randomId();
    const user = {
      id: randomId(),
      firstName: payload.firstName,
      lastName: payload.lastName,
      email,
      phoneNumber: payload.phoneNumber,
      organization: payload.organization,
      purposes: payload.purposes,
      roles: ['ORG_MEMBER'],
      emailVerified: false,
      organizationStatus: 'PENDING',
      createdAt: new Date().toISOString(),
      lastVerificationSentAt: Date.now(),
      salt,
      passwordHash: await hashPassword(payload.password, salt),
    };
    saveUsers([...getUsers(), user]);
    write(SESSION_KEY, { userId: user.id });
    return { user: toPublicUser(user) };
  },

  async login({ email, password }) {
    await delay();
    const user = getUsers().find((u) => u.email === email.trim().toLowerCase());
    const hash = user ? await hashPassword(password, user.salt) : null;
    if (!user || hash !== user.passwordHash) {
      throw demoError(401, 'Invalid email or password.');
    }
    write(SESSION_KEY, { userId: user.id });
    return { user: toPublicUser(user) };
  },

  async logout() {
    await delay(200);
    write(SESSION_KEY, null);
  },

  async restoreSession() {
    await delay(150);
    return toPublicUser(currentUserOrThrow());
  },

  async me() {
    await delay(150);
    return toPublicUser(currentUserOrThrow());
  },

  async forgotPassword({ email }) {
    await delay();
    const user = getUsers().find((u) => u.email === email.trim().toLowerCase());
    // A real backend emails the link and returns the same generic response either way.
    return {
      message: 'If an account exists for that email, a reset link has been sent.',
      demoResetToken: `demo-reset.${user ? user.id : randomId()}`,
    };
  },

  async resetPassword({ token, password }) {
    await delay();
    const id = token?.startsWith('demo-reset.') ? token.slice('demo-reset.'.length) : null;
    const user = id && getUsers().find((u) => u.id === id);
    if (!user) throw demoError(400, 'This reset link is invalid or has expired.');
    const salt = randomId();
    updateUser(user.id, { salt, passwordHash: await hashPassword(password, salt) });
    return { message: 'Password updated.' };
  },

  async verifyEmail(token) {
    await delay();
    const id = token?.startsWith('demo-verify.') ? token.slice('demo-verify.'.length) : null;
    const user = id && getUsers().find((u) => u.id === id);
    if (!user) throw demoError(400, 'This verification link is invalid or has expired.');
    updateUser(user.id, {
      emailVerified: true,
      organizationStatus: user.organizationStatus === 'PENDING' ? 'UNDER_REVIEW' : user.organizationStatus,
    });
    return { message: 'Email verified.' };
  },

  async resendVerificationEmail() {
    await delay();
    const user = currentUserOrThrow();
    const elapsed = Date.now() - (user.lastVerificationSentAt ?? 0);
    if (elapsed < RESEND_LIMIT_MS) {
      const retryAfter = Math.ceil((RESEND_LIMIT_MS - elapsed) / 1000);
      throw demoError(429, 'Please wait before requesting another email.', { 'retry-after': String(retryAfter) });
    }
    updateUser(user.id, { lastVerificationSentAt: Date.now() });
    return { message: 'Verification email sent.' };
  },

  async getVerificationStatus() {
    await delay(300);
    return verificationStatusOf(currentUserOrThrow());
  },
};

/** Simulation helpers used only by the demo control panel. */
export const demoTools = {
  getVerificationToken() {
    return `demo-verify.${currentUserOrThrow().id}`;
  },
  setOrganizationStatus(status, rejectionReason = null) {
    const user = currentUserOrThrow();
    return toPublicUser(updateUser(user.id, { organizationStatus: status, rejectionReason }));
  },
};
