#!/usr/bin/env bash
set -euo pipefail

ACTION="${1:-deploy}"
ENVIRONMENT="${2:-dev}"
COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.yml}"
BACKEND_SERVICE="backend"
IMAGE="deployflow-backend:latest"
PREVIOUS_IMAGE="deployflow-backend:previous"
STATE_FILE="${STATE_FILE:-./.deploy-state/previous-image.txt}"

log() {
  printf '[deployflow] %s\n' "$*"
}

fail() {
  printf '[deployflow] ERROR: %s\n' "$*" >&2
  exit 1
}

compose() {
  docker compose -f "$COMPOSE_FILE" "$@"
}

save_previous_image() {
  local current
  current="$(docker image inspect "$IMAGE" --format '{{.Id}}' 2>/dev/null || true)"

  if [[ -n "$current" ]]; then
    mkdir -p "$(dirname "$STATE_FILE")"
    docker tag "$current" "$PREVIOUS_IMAGE"
    printf '%s\n' "$PREVIOUS_IMAGE" > "$STATE_FILE"
    log "previous image saved as $PREVIOUS_IMAGE"
  else
    log "no current image found; rollback will be unavailable"
    rm -f "$STATE_FILE"
  fi
}

wait_for_health() {
  local attempt
  for attempt in $(seq 1 30); do
    if curl -fsS http://localhost:3000/health > /dev/null 2>&1; then
      log "health check passed"
      return 0
    fi
    sleep 2
  done
  fail "health check failed after 60 seconds"
}

deploy() {
  save_previous_image
  compose build "$BACKEND_SERVICE"
  compose up -d --force-recreate "$BACKEND_SERVICE"
  wait_for_health
  log "deployment to $ENVIRONMENT finished"
}

rollback() {
  [[ -f "$STATE_FILE" ]] || fail "no previous version recorded; nothing to roll back"

  docker tag "$PREVIOUS_IMAGE" "$IMAGE"
  compose up -d --force-recreate --no-deps "$BACKEND_SERVICE"
  wait_for_health
  log "rollback in $ENVIRONMENT finished"
}

case "$ACTION" in
  deploy)
    deploy
    ;;
  rollback)
    rollback
    ;;
  *)
    fail "unknown action '$ACTION' (use 'deploy' or 'rollback')"
    ;;
esac
