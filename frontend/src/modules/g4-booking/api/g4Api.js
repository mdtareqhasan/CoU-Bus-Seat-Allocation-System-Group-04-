export class G4ApiError extends Error {
  constructor(code = 'G4_UNKNOWN_ERROR', message = 'Request failed.', status = 0) {
    super(message);
    this.name = 'G4ApiError';
    this.code = code;
    this.message = message;
    this.status = status;
  }
}

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

function getAuthToken() {
  return (
    localStorage.getItem('token') ||
    localStorage.getItem('accessToken') ||
    localStorage.getItem('jwt') ||
    ''
  );
}

async function request(path, options = {}) {
  const token = getAuthToken();
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, { ...options, headers });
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
    const err = payload?.error || {};
    throw new G4ApiError(
      err.code || 'G4_REQUEST_FAILED',
      err.message || `Request failed with status ${response.status}.`,
      response.status,
    );
  }

  return payload;
}

export function searchTrips({ routeId, direction, date }) {
  const params = new URLSearchParams();
  if (routeId) params.set('routeId', String(routeId));
  if (direction) params.set('direction', String(direction));
  if (date) params.set('date', String(date));
  const query = params.toString();
  return request(`/api/g4/trips/search${query ? `?${query}` : ''}`);
}

export function fetchSeatMap(tripId) {
  return request(`/api/g4/trips/${encodeURIComponent(tripId)}/seats`);
}

export function createSeatHold(tripId, seatId) {
  return request(
    `/api/g4/trips/${encodeURIComponent(tripId)}/seats/${encodeURIComponent(seatId)}/hold`,
    { method: 'POST' },
  );
}

export function releaseSeatHold(holdId) {
  return request(`/api/g4/holds/${encodeURIComponent(holdId)}`, { method: 'DELETE' });
}

export function confirmBooking({ tripId, seatId, holdId }) {
  return request('/api/g4/bookings', {
    method: 'POST',
    body: JSON.stringify({ tripId, seatId, holdId }),
  });
}

export function fetchBooking(bookingId) {
  return request(`/api/g4/bookings/${encodeURIComponent(bookingId)}`);
}

export function fetchUpcomingBookings() {
  return request('/api/g4/bookings/upcoming');
}

export function reselectBookingSeat(bookingId, { newSeatId, newHoldId }) {
  return request(`/api/g4/bookings/${encodeURIComponent(bookingId)}/reselect`, {
    method: 'POST',
    body: JSON.stringify({ newSeatId, newHoldId }),
  });
}
