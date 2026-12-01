'use strict';

const express = require('express');
const request = require('supertest');

describe('M1 HTTP routes', () => {
  afterEach(() => { jest.resetModules(); jest.dontMock('../../../backend/src/modules/g4-booking/services/hold.service'); jest.dontMock('../../../backend/src/modules/g4-booking/services/booking.service'); });

  test('creates a hold using the authenticated user and returns 201', async () => {
    const createHold = jest.fn().mockResolvedValue({ holdId: 'h1', tripId: '10', seatId: '20', expiresAt: 'later', serverTime: 'now' });
    jest.doMock('../../../backend/src/modules/g4-booking/services/hold.service', () => ({ createHold, releaseHold: jest.fn() }));
    const router = require('../../../backend/src/modules/g4-booking/routes/hold.routes');
    const app = express();
    app.use((req, _res, next) => { req.user = { id: 7 }; next(); });
    app.use(router);
    const response = await request(app).post('/trips/10/seats/20/hold').send({ userId: 999 });
    expect(response.status).toBe(201);
    expect(createHold).toHaveBeenCalledWith({ userId: 7, tripId: 10, seatId: 20 });
  });

  test('releases a hold with 204 and never accepts a client-supplied user ID', async () => {
    const releaseHold = jest.fn().mockResolvedValue({ released: true });
    jest.doMock('../../../backend/src/modules/g4-booking/services/hold.service', () => ({ createHold: jest.fn(), releaseHold }));
    const router = require('../../../backend/src/modules/g4-booking/routes/hold.routes');
    const app = express();
    app.use((req, _res, next) => { req.user = { userId: 7 }; next(); });
    app.use(router);
    const response = await request(app).delete('/holds/123e4567-e89b-42d3-a456-426614174000').send({ userId: 999 });
    expect(response.status).toBe(204);
    expect(releaseHold).toHaveBeenCalledWith({ userId: 7, holdId: '123e4567-e89b-42d3-a456-426614174000' });
  });

  test('confirms and retrieves bookings in the agreed response shapes', async () => {
    const confirmBooking = jest.fn().mockResolvedValue({ bookingId: 'b1', bookingRef: 'CB-ABC123' });
    const getBookingById = jest.fn().mockResolvedValue({ bookingId: 'b1', bookingRef: 'CB-ABC123' });
    jest.doMock('../../../backend/src/modules/g4-booking/services/booking.service', () => ({ confirmBooking, getBookingById }));
    const router = require('../../../backend/src/modules/g4-booking/routes/booking.routes');
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => { req.user = { userId: 7 }; next(); });
    app.use('/bookings', router);
    const bookingId = '123e4567-e89b-42d3-a456-426614174000';
    const confirmed = await request(app).post('/bookings').send({ tripId: 10, seatId: 20, holdId: bookingId, userId: 999 });
    expect(confirmed.status).toBe(201);
    expect(confirmed.body).toEqual({ booking: { bookingId: 'b1', bookingRef: 'CB-ABC123' } });
    expect(confirmBooking).toHaveBeenCalledWith({ userId: 7, tripId: 10, seatId: 20, holdId: bookingId });
    const retrieved = await request(app).get(`/bookings/${bookingId}`);
    expect(retrieved.status).toBe(200);
    expect(retrieved.body).toEqual({ booking: { bookingId: 'b1', bookingRef: 'CB-ABC123' } });
  });
});
