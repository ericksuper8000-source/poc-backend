# poc-backend

API Node.js de la PoC DevSecOps sobre Kubernetes (AKS). Es el microservicio que consulta PostgreSQL y alimenta al frontend con los datos de pods y versión.

## Qué hace

- Expone `/health/live`, `/health/ready` y `/api/info`.
- Se conecta a PostgreSQL por variables de entorno.
- Reporta el pod, el nodo y la versión `APP_VERSION` que recibe del chart.
- Hace apagado ordenado: al recibir `SIGTERM`, deja de estar `ready`, espera `DRAIN_MS` y cierra.

## Endpoints

| Ruta | Respuesta |
| --- | --- |
| `GET /health/live` | `200` si el proceso vive |
| `GET /health/ready` | `200` si la BD está lista y no se está apagando; `503` si no |
| `GET /api/info` | `{participante, pod, nodo, version, pods:[{pod, total}]}` |

## Variables de entorno

| Variable | Uso | Default |
| --- | --- | --- |
| `PGHOST` | Host de PostgreSQL | localhost |
| `PGUSER` | Usuario de PostgreSQL | postgres |
| `PGPASSWORD` | Contraseña de PostgreSQL | - |
| `PGDATABASE` | Base de datos | postgres |
| `POD_NAME` | Nombre del pod (Downward API) | hostname |
| `NODE_NAME` | Nombre del nodo (Downward API) | desconocido |
| `APP_VERSION` | Versión mostrada por la API | v1 |
| `PARTICIPANTE` | Nombre mostrado en el front | Sin nombre |
| `DRAIN_MS` | Milisegundos de drenaje al recibir SIGTERM | 10000 |

## Cómo se comunica con los demás repos

```text
poc-backend (código)
   |
   | git tag cr-uat1-*
   v
GitHub Actions (ci.yml)
   |-- node --check / docker build
   |-- Trivy (falla con CRITICAL)
   |-- push ghcr.io/poc-backend:<tag>
   `-- yq actualiza image + appVersion en poc-backend-ops
                              |
                              v
ArgoCD (chart poc-central + values de poc-backend-ops)
   |
   v
Deployment/Service poc-backend en namespace poc
   |
   |-- PostgreSQL Service postgres:5432 usando el Secret poc-db (ESO/Vault)
   `-- El frontend nginx hace proxy /api/ a poc-backend.poc.svc.cluster.local:80
```

- El chart central `poc-central/charts/micro` crea el Deployment, Service, PDB y, si está activo, el `ExternalSecret`.
- El repo `poc-backend-ops` aporta `values.yaml` con la imagen por digest, réplicas, probes, recursos, `appVersion` y el bloque `externalSecrets`.
- El Secret `poc-db` lo genera External Secrets Operator desde Vault; el backend no conoce la contraseña.
- El frontend consume `/api/info` a través de nginx; el usuario final entra por el Ingress `poc.local`.
- El backend no sirve la UI ni crea el Ingress: eso es responsabilidad de `poc-frontend` y su chart.

## CI/CD

- Workflow `ci.yml`, disparado por tags `cr-uat1*`.
- Valida el tag con `^(cr)-(uat|dev|prod)([0-9]+)(-.*)?$`.
- Construye la imagen, la escanea con Trivy y la publica en ghcr.io.
- Actualiza `poc-backend-ops/cr/uat/1/values.yaml` con la imagen por digest y `appVersion`.
- Usa la deploy key `OPS_DEPLOY_KEY` (solo escribe en `poc-backend-ops`).
- Workflow `security.yml`: gitleaks en push/PR.

Al cierre de la PoC, la release 3 quedó con `appVersion: uat1-4-2d140cfd` e imagen `ghcr.io/ericksuper8000-source/poc-backend@sha256:023c84c...`. El número `4` viene del run de GitHub Actions (el run 3 se consumió en la prueba del tag inválido); el tag de release es `cr-uat1-3`.

## Imagen

El Dockerfile usa `node:22-alpine` y elimina npm del runtime; la app solo necesita `node` y `node_modules`. La imagen se publica desde GitHub Actions, no desde un `docker push` local.

Construcción local opcional:

```bash
docker build -t poc-backend:local .
```

## Uso local

```bash
npm ci
PGHOST=localhost PGUSER=poc PGPASSWORD=... PGDATABASE=poc npm start
```

Para validar sintaxis:

```bash
node --check server.js
```

## Seguridad

- Contenedor no-root, sin npm en runtime, con `readOnlyRootFilesystem` y `drop ALL` en el chart.
- Trivy bloquea `CRITICAL` antes de publicar.
- gitleaks corre en cada push/PR.
- No hay contraseñas en el repo: solo variables y referencias a Secrets.

## Repos relacionados

- [`poc-central`](https://github.com/ericksuper8000-source/poc-central): chart, ApplicationSet y herramientas.
- [`poc-frontend`](https://github.com/ericksuper8000-source/poc-frontend): UI nginx.
- [`poc-backend-ops`](https://github.com/ericksuper8000-source/poc-backend-ops): values del backend.
- [`poc-frontend-ops`](https://github.com/ericksuper8000-source/poc-frontend-ops): values del frontend.
