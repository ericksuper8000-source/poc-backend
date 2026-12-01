# poc-backend

API Node.js de la PoC DevSecOps sobre Kubernetes (AKS).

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
| `PGPASSWORD` | Contraseña de PostgreSQL | — |
| `PGDATABASE` | Base de datos | postgres |
| `POD_NAME` | Nombre del pod (Downward API) | hostname |
| `NODE_NAME` | Nombre del nodo (Downward API) | desconocido |
| `APP_VERSION` | Versión mostrada por la API | v1 |
| `PARTICIPANTE` | Nombre mostrado en el front | Sin nombre |
| `DRAIN_MS` | Milisegundos de drenaje al recibir SIGTERM | 10000 |

## Uso local

```bash
npm ci
PGHOST=localhost PGUSER=poc PGPASSWORD=... PGDATABASE=poc npm start
```

## Imagen

```bash
docker build -t ghcr.io/ericksuper8000-source/poc-backend:v1 .
docker push ghcr.io/ericksuper8000-source/poc-backend:v1
```
