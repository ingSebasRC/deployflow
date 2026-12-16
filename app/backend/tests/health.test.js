jest.mock('../src/db', () => ({
  query: jest.fn(),
}));

const request = require('supertest');
const app = require('../src/index');
const pool = require('../src/db');

describe('GET /health', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('returns 200 when the database is reachable', async () => {
    pool.query.mockResolvedValue([[{ result: 1 }], []]);

    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    expect(response.body.database).toBe('ok');
    expect(pool.query).toHaveBeenCalledWith('SELECT 1');
  });

  it('returns 503 when the database is unreachable', async () => {
    pool.query.mockRejectedValue(new Error('ECONNREFUSED'));

    const response = await request(app).get('/health');

    expect(response.status).toBe(503);
    expect(response.body.status).toBe('error');
    expect(response.body.database).toBe('unavailable');
  });
});
