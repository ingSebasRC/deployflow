# DeployFlow

Plataforma de despliegue automatizado (CI/CD) con verificación de salud en tiempo real y mecanismo de **rollback automático**. Diseñada como proyecto de portafolio para demostrar flujos de ingeniería DevOps/Cloud orientados a producción: construcción fuera del servidor, escaneo de vulnerabilidades, despliegue atómico mediante contenedores y recuperación ante fallos sin intervención manual.

> **Nota sobre disponibilidad:** Este entorno se despliega sobre una instancia **AWS EC2 (Free Tier)**. Para optimizar el uso de la capa gratuita y evitar cargos, la instancia se enciende únicamente durante pruebas y demostraciones; por lo tanto, la dirección IP pública varía en cada arranque y el enlace en vivo no permanece activo de forma permanente. Las evidencias completas de operación se encuentran documentadas en la sección de capturas.

---

## Arquitectura del Flujo CI/CD

```text
Push a main
   │
   ▼
GitHub Actions (Build Factory)
   ├── Pruebas automatizadas del backend (Node.js)
   ├── Build & Push de imágenes Docker → GHCR
   └── Escaneo de seguridad con Trivy (severidad CRITICAL)
   │
   ▼
Deploy vía SSH → AWS EC2 (Ubuntu)
   ├── docker compose pull (descarga sin compilar en el servidor)
   ├── Actualización de contenedores (Nginx + Node.js + MySQL 8.0)
   ├── Healthcheck HTTP contra /api/health (10 intentos x 3s)
   └── ¿HTTP 200?
        ├── Sí → Despliegue exitoso y limpieza de imágenes antiguas
        └── No → Rollback automático al IMAGE_TAG estable anterior
```

## Stack Tecnológico

- **Backend:** Node.js, Express, `mysql2`
- **Frontend:** HTML, CSS, JavaScript servidos mediante Nginx (Reverse Proxy)
- **Base de Datos:** MySQL 8.0 con volumen persistente y healthcheck nativo
- **Contenedores:** Docker y Docker Compose (`docker-compose.prod.yml`)
- **CI/CD y Registro:** GitHub Actions, GitHub Container Registry (GHCR)
- **Seguridad:** Trivy Vulnerability Scanner
- **Infraestructura:** AWS EC2 (Ubuntu), Bash scripting

## Estructura del Repositorio

```csharp
deployflow/
├── .github/
│   └── workflows/
│       └── cd-production.yml       # Pipeline de pruebas, build, Trivy y deploy SSH
├── app/
│   ├── backend/                    # API REST (/api/health, /api/deployments)
│   └── frontend/                   # Dashboard estático y configuración Nginx
├── docs/
│   ├── HEALTHY.PNG                 # Evidencia en producción (estado saludable)
│   ├── UNHEALTHY.PNG               # Evidencia de fallo simulado
│   └── ROLLBACK.PNG                # Evidencia de rollback automático en Actions
└── infra/
    ├── mysql/
    │   └── init.sql                # Inicialización del esquema
    ├── scripts/
    │   └── deploy.sh               # Script de despliegue atómico y rollback
    └── docker-compose.prod.yml     # Orquestación de producción en EC2
```

## Evidencias de Ejecución

### 1. Estado saludable en producción (`SYSTEM HEALTHY`)

Dashboard conectado a MySQL 8.0, mostrando la versión activa (`06d07db`), el entorno `production`, el uptime del contenedor y el historial automático de despliegues registrados.
![SYSTEM HEALTHY](docs/HEALTHY.PNG)


### 2. Detección de fallo (`UNHEALTHY`)

Comportamiento del monitor cuando la variable `SIMULATE_FAILURE=true` fuerza una respuesta degradada (`HTTP 503`) en el endpoint `/api/health`.
![UNHEALTHY](docs/UNHEALTHY.PNG)

### 3. Rollback automático en GitHub Actions

Ejecución real del script `deploy.sh`: tras 10 intentos fallidos recibiendo `HTTP 503`, el pipeline revierte automáticamente a la versión estable anterior, confirma que `deployflow-db` permanece saludable y finaliza con código de error `1` para alertar del incidente.
![UNHEALTHY](docs/ROLLBACK.PNG)


## Configuración y Despliegue

### Secretos requeridos en GitHub

Configurar en **Settings → Secrets and variables → Actions**:

- `EC2_HOST`: IP pública actual de la instancia EC2.
- `EC2_USER`: Usuario SSH (`ubuntu`).
- `EC2_SSH_KEY`: Clave privada `.pem` completa.

### Variables de entorno en el servidor (`/opt/deployflow/.env`)

```ini
GITHUB_REPO_OWNER=ingsebasrc
IMAGE_TAG=initial
DB_NAME=deployflow_db
DB_PASSWORD=TuPasswordSeguro123!
SIMULATE_FAILURE=false
```

> **Importante:** Docker y GHCR exigen que el nombre del repositorio e imagen en las etiquetas esté completamente en **minúsculas** (`ingsebasrc`).

### Comandos de diagnóstico en la EC2

```shell
# Verificar estado de contenedores
docker ps

# Probar el endpoint de salud directamente
curl -i [http://127.0.0.1:3000/api/health](http://127.0.0.1:3000/api/health)

# Inspeccionar logs del backend
docker compose --env-file /opt/deployflow/.env -f /opt/deployflow/infra/docker-compose.prod.yml logs -f backend

# Verificar espacio disponible en disco
df -h /
```

## Decisiones Técnicas y Problemas Resueltos

1. **GitHub Actions como *Build Factory*:** La compilación de imágenes se realiza exclusivamente en los runners de GitHub y se publica en GHCR. La instancia EC2 solo descarga imágenes ya construidas para evitar saturación de RAM y disco.
2. **Carga explícita de variables (`--env-file`):** Como `docker-compose.prod.yml` reside en `/opt/deployflow/infra/` y el archivo `.env` en `/opt/deployflow/`, `deploy.sh` pasa explícitamente `--env-file "$ENV_FILE"` en cada invocación de Compose.
3. **Autenticación MySQL 8.0 sin TLS interno:** Se habilitó `allowPublicKeyRetrieval: true` en el pool de conexiones de `mysql2` para resolver el error de autenticación `caching_sha2_password` dentro de la red privada de Docker.
4. **Etiquetas de imagen en minúsculas:** Se normalizó el propietario del repositorio a `ingsebasrc` en el workflow y en el `.env` para cumplir con la especificación OCI de Docker.

## Autor

**Sebastian Rodríguez Cárdenas**

GitHub: [@ingSebasRC](https://www.google.com/search?q=https://github.com/ingSebasRC)
