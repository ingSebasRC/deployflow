async function fetchHealth() {
  const badge = document.getElementById('status-badge');
  try {
    const res = await fetch('/api/health');
    const data = await res.json();

    document.getElementById('active-version').textContent = data.version || 'N/A';
    document.getElementById('db-status').textContent = data.database || 'DISCONNECTED';
    document.getElementById('environment').textContent = data.environment || 'unknown';
    document.getElementById('uptime').textContent = `${data.uptime_seconds ?? 0}s`;

    if (res.ok && data.status === 'HEALTHY') {
      badge.textContent = 'System Healthy';
      badge.className = 'badge badge-healthy';
    } else {
      badge.textContent = data.status || 'Degraded';
      badge.className = 'badge badge-degraded';
    }
  } catch (err) {
    badge.textContent = 'API Unreachable';
    badge.className = 'badge badge-degraded';
  }
}

async function fetchDeployments() {
  const tbody = document.getElementById('deployments-body');
  try {
    const res = await fetch('/api/deployments');
    const data = await res.json();

    if (!data.deployments || data.deployments.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" class="empty">Sin despliegues registrados aún.</td></tr>';
      return;
    }

    tbody.innerHTML = data.deployments
      .map(
        (item) => `
        <tr>
          <td>#${item.id}</td>
          <td><code>${item.version}</code></td>
          <td>${item.environment}</td>
          <td>${item.status}</td>
          <td>${new Date(item.deployed_at).toLocaleString()}</td>
        </tr>
      `
      )
      .join('');
  } catch (err) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty">No se pudo cargar el historial.</td></tr>';
  }
}

function refreshAll() {
  fetchHealth();
  fetchDeployments();
}

document.getElementById('refresh-btn').addEventListener('click', refreshAll);
refreshAll();
setInterval(fetchHealth, 10000);