const request = require('supertest');

describe('standalone development app', () => {
  const originalDemoAuth = process.env.LOCAL_DEMO_AUTH;
  let app;

  beforeAll(() => {
    process.env.LOCAL_DEMO_AUTH = 'true';
    ({ createApp: app } = require('../../backend/src/app'));
  });

  afterAll(() => {
    if (originalDemoAuth === undefined) delete process.env.LOCAL_DEMO_AUTH;
    else process.env.LOCAL_DEMO_AUTH = originalDemoAuth;
  });

  test('returns a health response', async () => {
    await request(app()).get('/health').expect(200, { status: 'ok', service: 'cou-seat-allocation-g4' });
  });

  test('serves the OpenAPI interface', async () => {
    const response = await request(app()).get('/api/g4/docs/').expect(200);
    expect(response.text).toContain('swagger-ui');
  });
});
