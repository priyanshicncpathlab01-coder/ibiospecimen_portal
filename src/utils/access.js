// UI-level access helpers. These only decide what to *show*; the backend enforces access.

const AUTH_PATHS = ['/login', '/signup', '/forgot-password', '/reset-password', '/verify-email', '/accept-invitation'];

export function isAccessApproved(user) {
  return user?.accessApproved === true;
}

export function hasRole(user, role) {
  return Array.isArray(user?.roles) && user.roles.includes(role);
}

/** Where to send a user right after they authenticate. */
export function getPostAuthDestination(user, from) {
  if (!isAccessApproved(user)) return '/verification-pending';
  const path = from?.pathname;
  if (path && path.startsWith('/') && !path.startsWith('//') && !AUTH_PATHS.includes(path)) {
    return `${path}${from.search ?? ''}`;
  }
  return '/dashboard';
}
