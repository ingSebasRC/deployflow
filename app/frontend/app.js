const API_BASE = '/api';
const REFRESH_INTERVAL = 15000;

const elements = {
  lastUpdate: document.getElementById('last-update'),
  refreshBtn: document.getElementById('refresh-btn'),
  healthBadge: document.getElementById('health-badge'),
  apiStatus: document.getElementById('api-status'),
  dbStatus: document.getElementById('db-status'),
  healthTime: document.getElementById('health-time'),
  healthError: document.getElementById('health-error'),
  deploymentsCount: document.getElementById('deployments-count'),
  deploymentsBody: document.getElementById('deployments-body'),
  deploymentsError: document.getElementById('deployments-error'),
  simulateBtn: document.getElementById('simulate-btn'),
  simulateResult: document.getElementById('simulate-result'),
};

async function request(path, options) {
  const response = await fetch(`${API_BASE}${path}`, options);
  let body = null;

  try {
    body = await response.json();
  } catch (error) {
    body = null;
  }

  if (!response.ok) {
    const message = body && (body.error || body.message);
    const error = new Error(message || `HTTP ${response.status}`);
    error.status = response.status;
    error.body = body;
    throw error;
  }

  return body;
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}

function setBadge(element, label, variant) {
  element.textContent = label;
  element.className = `badge badge-${variant}`;
}

function setError(element, message) {
  if (message) {
    element.textContent = message;
    element.hidden = false;
  } else {
    element.textContent = '';
    element.hidden = true;
  }
}

async function loadHealth() {
  try {
    const health = await request('/health');
    const ok = health.status === 'ok';

    setBadge(elements.healthBadge, ok ? 'Operativo' : 'Degradado', ok ? 'success' : 'danger');
    elements.apiStatus.textContent = ok ? 'Disponible' : health.status;
    elements.dbStatus.textContent = health.database === 'ok' ? 'Conectada' : 'Sin conexión';
    elements.healthTime.textContent = formatDate(health.timestamp);
    setError(elements.healthError, null);
  } catch (error) {
    setBadge(elements.healthBadge, 'Caído', 'danger');
    elements.apiStatus.textContent = 'Sin respuesta';
    elements.dbStatus.textContent = 'Desconocido';
    elements.healthTime.textContent = '—';
    setError(elements.healthError, `No se pudo consultar /health: ${error.message}`);
  }
}

function renderDeployments(deployments) {
  elements.deploymentsBody.replaceChildren();

  if (!deployments.length) {
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 5;
    cell.className = 'empty';
    cell.textContent = 'No hay despliegues registrados';
    row.appendChild(cell);
    elements.deploymentsBody.appendChild(row);
    return;
  }

  deployments.forEach((deployment) => {
    const row = document.createElement('tr');

    const values = [
      deployment.service,
      deployment.version,
      deployment.environment,
      null,
      formatDate(deployment.created_at),
    ];

    values.forEach((value, index) => {
      const cell = document.createElement('td');
      if (index === 3) {
        const pill = document.createElement('span');
        const status = String(deployment.status || 'unknown').toLowerCase();
        const variant = ['success', 'failed', 'pending', 'in_progress'].includes(status)
          ? status
          : 'pending';
        pill.className = `status-pill status-${variant}`;
        pill.textContent = status.replace('_', ' ');
        cell.appendChild(pill);
      } else {
        cell.textContent = value ?? '—';
      }
      row.appendChild(cell);
    });

    elements.deploymentsBody.appendChild(row);
  });
}

async function loadDeployments() {
  try {
    const deployments = await request('/deployments');
    renderDeployments(deployments);
    elements.deploymentsCount.textContent = String(deployments.length);
    elements.deploymentsCount.className = 'badge badge-success';
    setError(elements.deploymentsError, null);
  } catch (error) {
    elements.deploymentsBody.replaceChildren();
    const row = document.createElement('tr');
    const cell = document.createElement('td');
    cell.colSpan = 5;
    cell.className = 'empty';
    cell.textContent = 'No se pudo cargar el historial';
    row.appendChild(cell);
    elements.deploymentsBody.appendChild(row);
    elements.deploymentsCount.textContent = '—';
    elements.deploymentsCount.className = 'badge badge-danger';
    setError(elements.deploymentsError, `No se pudo consultar /deployments: ${error.message}`);
  }
}

async function refresh() {
  elements.lastUpdate.textContent = 'Actualizando...';
  elements.refreshBtn.disabled = true;

  await Promise.all([loadHealth(), loadDeployments()]);

  elements.lastUpdate.textContent = `Actualizado ${new Date().toLocaleTimeString()}`;
  elements.refreshBtn.disabled = false;
}

async function simulateFailure() {
  elements.simulateBtn.disabled = true;
  setError(elements.simulateResult, 'Enviando petición...');

  try {
    await request('/simulate-fail', { method: 'POST' });
    setError(elements.simulateResult, 'La API respondió 200 inesperadamente.');
  } catch (error) {
    setError(
      elements.simulateResult,
      `Fallo simulado recibido correctamente (HTTP ${error.status || 'desconocido'}): ${error.message}`
    );
  } finally {
    elements.simulateBtn.disabled = false;
  }
}

elements.refreshBtn.addEventListener('click', refresh);
elements.simulateBtn.addEventListener('click', simulateFailure);

refresh();
setInterval(refresh, REFRESH_INTERVAL);
