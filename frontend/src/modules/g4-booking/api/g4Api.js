const API_ROOT = (import.meta.env?.VITE_API_BASE_URL || '/api/g4').replace(/\/$/, '');

let authTokenProvider = null;

// The host application can supply its existing JWT without coupling this module
// to a particular auth library or storage convention.
export function setG4AuthTokenProvider(provider) {
  authTokenProvider = typeof provider === 'function' ? provider : null;
}

function readAuthToken() {
  if (authTokenProvider) return authTokenProvider();
  if (typeof window === 'undefined') return null;
  if (window.__G4_AUTH_TOKEN__) return window.__G4_AUTH_TOKEN__;
  try {
    return window.localStorage.getItem('accessToken') || window.localStorage.getItem('token');
  } catch {
    return null;
  }
}

async function request(path, { method = 'GET', body, signal } = {}) {
  const token = readAuthToken();
  const response = await fetch(`${API_ROOT}${path}`, {
    method,
    credentials: 'include',
    signal,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });

  if (response.status === 204) return null;
  let payload;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!response.ok) {
    const details = payload?.error || payload || {};
    const error = new Error(details.message || `Request failed with status ${response.status}.`);
    error.code = details.code || (response.status === 401 ? 'UNAUTHORIZED' : 'NETWORK_ERROR');
    error.status = response.status;
    throw error;
  }
  return payload;
}

export function fetchSeatMap(tripId, options) {
  return request(`/trips/${encodeURIComponent(tripId)}/seats`, options);
}

export function createSeatHold(tripId, seatId, options) {
  return request(`/trips/${encodeURIComponent(tripId)}/seats/${encodeURIComponent(seatId)}/hold`, {
    ...options,
    method: 'POST',
    body: {}
  });
}

export function releaseSeatHold(holdId, options) {
  return request(`/holds/${encodeURIComponent(holdId)}`, { ...options, method: 'DELETE' });
}

export function confirmBooking(booking, options) {
  return request('/bookings', { ...options, method: 'POST', body: booking });
}

export function fetchBooking(bookingId, options) {
  return request(`/bookings/${encodeURIComponent(bookingId)}`, options);
}

export function reselectBookingSeat(bookingId, change, options) {
  return request(`/bookings/${encodeURIComponent(bookingId)}/reselect`, {
    ...options,
    method: 'POST',
    body: change
  });
}
