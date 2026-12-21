const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;
const APP_VERSION = process.env.APP_VERSION || 'v1.0.0-local';
const ENVIRONMENT = process.env.NODE_ENV || 'development';
const SIMULATE_FAILURE = process.env.SIMULATE_FAILURE === 'true';

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'secret',
  database: process.env.DB_NAME || 'deployflow_db',
  waitForConnections: true,
  connectionLimit: 10,
  allowPublicKeyRetrieval: true
});

// Registrar automáticamente cada arranque exitoso de versión
async function registerDeployment() {
  if (SIMULATE_FAILURE) return;
  try {
    await pool.query(
      'INSERT INTO deployments (version, environment, status) VALUES (?, ?, ?)',
      [APP_VERSION, ENVIRONMENT, 'ACTIVE']
    );
    console.log(`[INFO] Despliegue registrado en MySQL: ${APP_VERSION}`);
  } catch (err) {
    console.error('[WARN] No se pudo registrar el despliegue inicial:', err.message);
  }
}

// Endpoint crítico para Docker y el script de Rollback
app.get('/api/health', async (req, res) => {
  if (SIMULATE_FAILURE) {
    return res.status(503).json({
      status: 'UNHEALTHY',
      reason: 'Simulated critical failure for rollback testing',
      version: APP_VERSION
    });
  }

  try {
    await pool.query('SELECT 1');
    res.status(200).json({
      status: 'HEALTHY',
      database: 'CONNECTED',
      version: APP_VERSION,
      environment: ENVIRONMENT,
      uptime_seconds: Math.floor(process.uptime())
    });
  } catch (error) {
    res.status(503).json({
      status: 'DEGRADED',
      database: 'DISCONNECTED',
      error: error.message
    });
  }
});

// Historial de despliegues para el Frontend
app.get('/api/deployments', async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, version, environment, status, deployed_at FROM deployments ORDER BY id DESC LIMIT 10'
    );
    res.json({ current_version: APP_VERSION, deployments: rows });
  } catch (error) {
    res.status(500).json({ error: 'Error consultando historial de despliegues' });
  }
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`DeployFlow API corriendo en puerto ${PORT} (${APP_VERSION})`);
    // Esperar 3 segundos a que MySQL termine de aceptar conexiones en el primer arranque
    setTimeout(registerDeployment, 3000);
  });
}

module.exports = app;