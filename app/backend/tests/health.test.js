const request = require('supertest');

describe('DeployFlow API Healthcheck', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  test('Debe responder 503 UNHEALTHY cuando SIMULATE_FAILURE es true', async () => {
    process.env.SIMULATE_FAILURE = 'true';
    process.env.APP_VERSION = 'v1.0.0-test';

    const app = require('../src/index');
    const res = await request(app).get('/api/health');

    expect(res.statusCode).toBe(503);
    expect(res.body.status).toBe('UNHEALTHY');
    expect(res.body.version).toBe('v1.0.0-test');
  });
});