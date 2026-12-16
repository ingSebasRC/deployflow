const express = require('express');
const pool = require('./db');

const app = express();

app.use(express.json());

app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.status(200).json({
      status: 'ok',
      database: 'ok',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(503).json({
      status: 'error',
      database: 'unavailable',
      error: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

app.get('/deployments', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, service, version, environment, status, created_at FROM deployments ORDER BY created_at DESC LIMIT 100'
    );
    res.status(200).json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/simulate-fail', (req, res) => {
  res.status(500).json({
    error: 'Simulated failure',
    message: 'This endpoint intentionally fails to test the pipeline alerting.',
    timestamp: new Date().toISOString(),
  });
});

const port = Number(process.env.PORT || 3000);

if (require.main === module) {
  app.listen(port, () => {
    console.log(`deployflow backend listening on port ${port}`);
  });
}

module.exports = app;
