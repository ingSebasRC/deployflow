#!/usr/bin/env bash
set -euo pipefail

NEW_TAG=$1
APP_DIR="/opt/deployflow"
ENV_FILE="$APP_DIR/.env"
COMPOSE_FILE="$APP_DIR/infra/docker-compose.prod.yml"
HEALTH_URL="http://127.0.0.1:3000/api/health"

cd "$APP_DIR"

# 1. Guardar el tag actual antes de cambiar nada
CURRENT_TAG=$(grep "^IMAGE_TAG=" "$ENV_FILE" | cut -d '=' -f2 || echo "initial")
echo "[INFO] Versión actual: $CURRENT_TAG | Nueva versión: $NEW_TAG"

# 2. Actualizar IMAGE_TAG en .env y descargar las nuevas imágenes
sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=$NEW_TAG/" "$ENV_FILE"
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" pull backend frontend
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" up -d --remove-orphans

# 3. Verificar salud de la API (10 intentos x 3s = 30s)
echo "[INFO] Verificando salud en $HEALTH_URL..."
for i in {1..10}; do
  STATUS=$(curl -s -o /dev/null -w "%{http_code}" "$HEALTH_URL" || echo "000")
  if [ "$STATUS" == "200" ]; then
    echo "[SUCCESS] Despliegue exitoso. Versión $NEW_TAG activa."
    docker image prune -f > /dev/null 2>&1
    exit 0
  fi
  echo "[WAIT] Intento $i/10: HTTP $STATUS. Esperando 3s..."
  sleep 3
done

# 4. Rollback automático si falla
echo "[ERROR] Healthcheck falló para $NEW_TAG. Ejecutando rollback a $CURRENT_TAG..."
sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=$CURRENT_TAG/" "$ENV_FILE"
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" up -d --remove-orphans

echo "[ROLLBACK] Restaurado a la versión estable: $CURRENT_TAG"
exit 1