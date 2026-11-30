module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.test.js'],
  clearMocks: true,
  collectCoverageFrom: ['backend/src/modules/g4-booking/**/*.js', '!**/docs/**']
};
