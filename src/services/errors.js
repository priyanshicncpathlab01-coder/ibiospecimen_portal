/**
 * Turns an Axios (or demo) error into a user-facing message.
 * Understands Spring's default error body ({ message }) and RFC 7807 ProblemDetail ({ detail }).
 */
export function getErrorMessage(error, overrides = {}, fallback = 'Something went wrong. Please try again.') {
  if (!error?.response) {
    if (error?.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
    return 'Unable to reach the server. Check your connection and try again.';
  }

  const { status, data } = error.response;
  if (overrides[status]) return overrides[status];
  if (status === 429) return 'Too many attempts. Please wait a moment and try again.';
  if (status >= 500) return 'Something went wrong on our side. Please try again shortly.';
  return data?.message || data?.detail || fallback;
}

/** Field-level validation errors returned by the backend, as [{ field, message }]. */
export function getFieldErrors(error) {
  const data = error?.response?.data;
  // The organization API sends errors as a { field: message } map.
  if (data?.errors && typeof data.errors === 'object' && !Array.isArray(data.errors)) {
    return Object.entries(data.errors)
      .filter(([field, message]) => field && message)
      .map(([field, message]) => ({ field, message }));
  }
  const list = data?.fieldErrors || data?.errors;
  if (!Array.isArray(list)) return [];
  return list.filter((item) => item?.field && (item.message || item.defaultMessage)).map((item) => ({
    field: item.field,
    message: item.message || item.defaultMessage,
  }));
}

/** Seconds from a Retry-After header, if the backend sent one. */
export function getRetryAfterSeconds(error) {
  const value = Number(error?.response?.headers?.['retry-after']);
  return Number.isFinite(value) && value > 0 ? value : null;
}
