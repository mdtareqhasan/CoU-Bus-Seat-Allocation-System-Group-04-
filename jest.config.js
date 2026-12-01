module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/tests/**/*.test.js'],
  transform: { '^.+\\.[jt]sx?$': '<rootDir>/jest.transformer.cjs' },
  clearMocks: true,
  collectCoverageFrom: ['backend/src/modules/g4-booking/**/*.js', '!**/docs/**']
};
