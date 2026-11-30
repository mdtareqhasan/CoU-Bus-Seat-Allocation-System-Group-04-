jest.mock('../../../backend/src/modules/g4-booking/services/tripSearch.service', () => ({
  searchBookableTrips: jest.fn(),
}));
jest.mock('../../../backend/src/modules/g4-booking/services/reselect.service', () => ({
  reselectSeat: jest.fn(),
}));

const { searchBookableTrips } = require('../../../backend/src/modules/g4-booking/services/tripSearch.service');
const { reselectSeat } = require('../../../backend/src/modules/g4-booking/services/reselect.service');
const { searchTrips } = require('../../../backend/src/modules/g4-booking/controllers/tripSearch.controller');
const { reselect } = require('../../../backend/src/modules/g4-booking/controllers/reselect.controller');
const {
  validateSearchQuery, validateHoldParams, validateConfirmBody, validateReselectBody,
  validateTripId, validateBookingId,
} = require('../../../backend/src/modules/g4-booking/validators/g4.validators');

function response() {
  const res = { status: jest.fn(), json: jest.fn(), end: jest.fn() };
  res.status.mockReturnValue(res);
  res.json.mockReturnValue(res);
  return res;
}

beforeEach(() => jest.clearAllMocks());

describe('M2 request validators', () => {
  test('accepts valid contract inputs and rejects invalid dates, IDs and directions', () => {
    expect(validateSearchQuery({ routeId: '3', direction: 'TO_CAMPUS', date: '2030-12-01' }).success).toBe(true);
    expect(validateSearchQuery({ direction: 'SIDEWAYS', date: '2030-12-01' }).success).toBe(false);
    expect(validateSearchQuery({ date: '2030-02-30' }).success).toBe(false);
    expect(validateHoldParams({ tripId: '1', seatId: '2' }).success).toBe(true);
    expect(validateHoldParams({ tripId: '0', seatId: '-2' }).success).toBe(false);
    expect(validateConfirmBody({ tripId: 1, seatId: 2, holdId: 'not-a-uuid' }).success).toBe(false);
    expect(validateReselectBody({ newSeatId: 2, newHoldId: '123e4567-e89b-12d3-a456-426614174000' }).success).toBe(true);
    expect(validateTripId({ tripId: 'abc' }).success).toBe(false);
    expect(validateBookingId({ bookingId: 'bad-id' }).success).toBe(false);
  });
});

describe('M2 request controllers', () => {
  test('requires authenticated user context for trip search', async () => {
    const res = response();
    await searchTrips({ query: { date: '2030-12-01' } }, res, jest.fn());
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({ error: { code: 'G4_FORBIDDEN', message: 'Please sign in to search trips.' } });
    expect(searchBookableTrips).not.toHaveBeenCalled();
  });

  test('rejects malformed reselection before calling its service', async () => {
    const res = response();
    await reselect({
      params: { bookingId: 'bad-id' }, body: { newSeatId: -1, newHoldId: 'bad-id' }, user: { id: 7 },
    }, res, jest.fn());
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.objectContaining({ code: 'G4_VALIDATION_FAILED' }) }));
    expect(reselectSeat).not.toHaveBeenCalled();
  });

  test('rejects unauthenticated reselection', async () => {
    const res = response();
    await reselect({
      params: { bookingId: '123e4567-e89b-12d3-a456-426614174000' },
      body: { newSeatId: 2, newHoldId: '123e4567-e89b-12d3-a456-426614174000' },
    }, res, jest.fn());
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ error: expect.objectContaining({ code: 'G4_FORBIDDEN' }) }));
    expect(reselectSeat).not.toHaveBeenCalled();
  });
});
