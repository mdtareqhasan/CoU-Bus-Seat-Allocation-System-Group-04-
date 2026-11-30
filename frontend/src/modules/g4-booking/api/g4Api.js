export class G4ApiError extends Error {
  constructor(code = 'G4_UNKNOWN_ERROR', message = 'Request failed.', status = 0) {
    super(message);
    this.name = 'G4ApiError';
    this.code = code;
    this.message = message;
    this.status = status;
  }
}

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
    return (
      window.localStorage.getItem('accessToken') ||
      window.localStorage.getItem('token') ||
      window.localStorage.getItem('jwt')
    );
  } catch {
    return null;
  }
}

async function request(path, { method = 'GET', body, signal } = {}) {
  const token = readAuthToken();
  let response;
  try {
    response = await fetch(`${API_ROOT}${path}`, {
      method,
      credentials: 'include',
      signal,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new G4ApiError('G4_NETWORK_ERROR', 'Network request failed.', 0);
  }

  if (response.status === 204) return null;

  let payload = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const err = payload?.error || payload || {};
    throw new G4ApiError(
      err.code || (response.status === 401 ? 'UNAUTHORIZED' : 'G4_REQUEST_FAILED'),
      err.message || `Request failed with status ${response.status}.`,
      response.status,
    );
  }

  return payload;
}

export function searchTrips({ routeId, direction, date } = {}) {
  const params = new URLSearchParams();
  if (routeId) params.set('routeId', String(routeId));
  if (direction) params.set('direction', String(direction));
  if (date) params.set('date', String(date));
  const query = params.toString();
  return request(`/trips/search${query ? `?${query}` : ''}`);
}

export function fetchSeatMap(tripId, options) {
  return request(`/trips/${encodeURIComponent(tripId)}/seats`, options);
}

export function createSeatHold(tripId, seatId, options) {
  return request(`/trips/${encodeURIComponent(tripId)}/seats/${encodeURIComponent(seatId)}/hold`, {
    ...options,
    method: 'POST',
    body: {},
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

export function fetchUpcomingBookings(options) {
  return request('/bookings/upcoming', options);
}

export function reselectBookingSeat(bookingId, change, options) {
  return request(`/bookings/${encodeURIComponent(bookingId)}/reselect`, {
    ...options,
    method: 'POST',
    body: change,
  });
}
