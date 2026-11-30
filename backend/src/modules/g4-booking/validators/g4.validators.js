const { z } = require('zod');

const direction = z.enum(['TO_CAMPUS', 'FROM_CAMPUS']);
const positiveId = z.coerce.number().int().positive();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, 'Date must be a valid YYYY-MM-DD date.');

function validateSearchQuery(query) {
  return z.object({
    routeId: positiveId.optional(),
    direction: direction.optional(),
    date: isoDate,
  }).strict().safeParse(query);
}

function validateHoldParams(params) {
  return z.object({ tripId: positiveId, seatId: positiveId }).strict().safeParse(params);
}

function validateConfirmBody(body) {
  return z.object({ tripId: positiveId, seatId: positiveId, holdId: z.string().uuid() })
    .strict().safeParse(body);
}

function validateReselectBody(body) {
  return z.object({ newSeatId: positiveId, newHoldId: z.string().uuid() })
    .strict().safeParse(body);
}

function validateTripId(params) {
  return z.object({ tripId: positiveId }).strict().safeParse(params);
}

function validateBookingId(params) {
  return z.object({ bookingId: z.string().uuid() }).strict().safeParse(params);
}

module.exports = {
  validateSearchQuery, validateHoldParams, validateConfirmBody, validateReselectBody,
  validateTripId, validateBookingId,
};
