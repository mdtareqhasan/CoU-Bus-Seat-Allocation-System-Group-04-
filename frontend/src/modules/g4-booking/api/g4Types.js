/**
 * @typedef {Object} Trip
 * @property {number} tripId
 * @property {number} routeId
 * @property {string} routeName
 * @property {string} direction
 * @property {string} departureTime
 * @property {string} bookingCloseTime
 * @property {number} capacity
 * @property {number} booked
 * @property {number} remaining
 * @property {boolean} bookingOpen
 */

/**
 * @typedef {Object} Seat
 * @property {number} seatId
 * @property {string} seatNumber
 * @property {number} row
 * @property {number} col
 * @property {string} category
 * @property {'AVAILABLE'|'BOOKED'|'HELD'|'OUT_OF_SERVICE'} status
 * @property {boolean} heldByMe
 */

/**
 * @typedef {Object} SeatLayout
 * @property {number} rows
 * @property {number} cols
 * @property {number} aisleAfterCol
 * @property {{row:number,col:number}} driver
 * @property {{row:number,col:number}[]} doors
 */

/**
 * @typedef {Object} SeatMapResponse
 * @property {number} tripId
 * @property {string} serverTime
 * @property {SeatLayout} layout
 * @property {Seat[]} seats
 */

/**
 * @typedef {Object} Hold
 * @property {string} holdId
 * @property {number} tripId
 * @property {number} seatId
 * @property {string} expiresAt
 * @property {string} serverTime
 */

/**
 * @typedef {Object} Booking
 * @property {string} bookingId
 * @property {string} bookingRef
 * @property {string} status
 * @property {number} tripId
 * @property {string} routeName
 * @property {string} departureTime
 * @property {number} seatId
 * @property {string} seatNumber
 * @property {string} createdAt
 */

/**
 * @typedef {Object} G4ApiErrorShape
 * @property {string} code
 * @property {string} message
 * @property {number} [status]
 */

export {};
