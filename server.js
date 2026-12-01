const http = require('http');
const { Pool } = require('pg');

// Config solo por variables de entorno: PGHOST, PGUSER, PGPASSWORD, PGDATABASE las lee pg solo.
const pool = new Pool({ max: 5 });
const POD = process.env.POD_NAME || require('os').hostname();
const NODO = process.env.NODE_NAME || 'desconocido';
const VERSION = process.env.APP_VERSION || 'v1';
const PARTICIPANTE = process.env.PARTICIPANTE || 'Sin nombre';
const DRAIN_MS = Number(process.env.DRAIN_MS || 10000);
let listo = false, apagando = false;

async function init() {
  for (let i = 1; i <= 30; i++) {
    try {
      await pool.query('CREATE TABLE IF NOT EXISTS participante (id int PRIMARY KEY, nombre text NOT NULL)');
      await pool.query('CREATE TABLE IF NOT EXISTS hits (pod text PRIMARY KEY, nodo text, total bigint NOT NULL DEFAULT 0, visto timestamptz NOT NULL DEFAULT now())');
      await pool.query('INSERT INTO participante (id, nombre) VALUES (1, $1) ON CONFLICT (id) DO UPDATE SET nombre = EXCLUDED.nombre', [PARTICIPANTE]);
      listo = true;
      console.log(`listo pod=${POD} version=${VERSION}`);
      return;
    } catch (e) {
      console.log(`BD no disponible (intento ${i}): ${e.message}`);
      await new Promise(r => setTimeout(r, 2000));
    }
  }
  process.exit(1);
}

const json = (res, code, body) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };

const server = http.createServer(async (req, res) => {
  try {
    if (req.url === '/health/live') return json(res, 200, { ok: true });
    if (req.url === '/health/ready') return json(res, listo && !apagando ? 200 : 503, { listo, apagando });
    if (req.url === '/api/info') {
      await pool.query('INSERT INTO hits (pod, nodo, total, visto) VALUES ($1, $2, 1, now()) ON CONFLICT (pod) DO UPDATE SET total = hits.total + 1, visto = now()', [POD, NODO]);
      const p = await pool.query('SELECT nombre FROM participante WHERE id = 1');
      const pods = await pool.query("SELECT pod, nodo, total FROM hits WHERE visto > now() - interval '20 seconds' ORDER BY pod");
      return json(res, 200, { participante: p.rows[0]?.nombre, pod: POD, nodo: NODO, version: VERSION, pods: pods.rows });
    }
    json(res, 404, { error: 'no existe' });
  } catch (e) {
    console.error(e.message);
    json(res, 500, { error: 'error interno' });
  }
});

// Apagado ordenado: dejar de estar "ready", esperar a que Kubernetes saque el pod del Service, terminar lo pendiente.
process.on('SIGTERM', () => {
  apagando = true;
  console.log(`SIGTERM: drenando ${DRAIN_MS} ms`);
  setTimeout(() => server.close(() => pool.end().then(() => process.exit(0))), DRAIN_MS);
});

server.listen(8080, () => console.log('escuchando en :8080'));
init();
