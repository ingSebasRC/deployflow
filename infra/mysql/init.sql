CREATE DATABASE IF NOT EXISTS deployflow
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE deployflow;

CREATE TABLE IF NOT EXISTS deployments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  service VARCHAR(120) NOT NULL,
  version VARCHAR(60) NOT NULL,
  environment VARCHAR(40) NOT NULL DEFAULT 'dev',
  status ENUM('pending', 'in_progress', 'success', 'failed', 'rolled_back') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_deployments_created_at (created_at DESC),
  INDEX idx_deployments_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO deployments (service, version, environment, status, created_at)
SELECT 'api', '1.0.0', 'dev', 'success', NOW() - INTERVAL 2 HOUR
WHERE NOT EXISTS (SELECT 1 FROM deployments);

INSERT INTO deployments (service, version, environment, status, created_at)
SELECT 'web', '1.0.0', 'dev', 'success', NOW() - INTERVAL 1 HOUR
WHERE NOT EXISTS (SELECT 1 FROM deployments WHERE service = 'web');
