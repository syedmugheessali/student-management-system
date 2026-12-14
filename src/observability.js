const client = require('prom-client');

/**
 * Prometheus metrics and structured (JSON) request logging.
 * Each app instance gets its own registry so tests stay isolated.
 */
function createObservability({ store, version, log = defaultLogger() }) {
  const registry = new client.Registry();
  registry.setDefaultLabels({ app: 'student-management-system', version });
  client.collectDefaultMetrics({ register: registry });

  const httpRequests = new client.Counter({
    name: 'http_requests_total',
    help: 'Total HTTP requests handled, by method, route and status code',
    labelNames: ['method', 'route', 'status'],
    registers: [registry],
  });

  const httpDuration = new client.Histogram({
    name: 'http_request_duration_seconds',
    help: 'HTTP request latency in seconds',
    labelNames: ['method', 'route', 'status'],
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5],
    registers: [registry],
  });

  new client.Gauge({
    name: 'students_total',
    help: 'Number of students currently stored',
    registers: [registry],
    async collect() {
      try {
        this.set((await store.list()).length);
      } catch {
        // database unavailable: keep the last value; app_database_up reports the outage
      }
    },
  });

  new client.Gauge({
    name: 'app_database_up',
    help: '1 when the database answers a ping, 0 otherwise',
    registers: [registry],
    async collect() {
      try {
        await store.ping();
        this.set(1);
      } catch {
        this.set(0);
      }
    },
  });

  // Records metrics and writes one JSON log line per request.
  function middleware(req, res, next) {
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      const seconds = Number(process.hrtime.bigint() - start) / 1e9;
      // Use the matched route pattern (e.g. /api/students/:id) to keep label cardinality low.
      const route = req.route ? `${req.baseUrl}${req.route.path === '/' ? '' : req.route.path}` || '/' : 'unmatched';
      const labels = { method: req.method, route, status: String(res.statusCode) };
      if (req.path !== '/metrics') {
        httpRequests.inc(labels);
        httpDuration.observe(labels, seconds);
      }
      log({
        level: res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
        msg: 'request',
        method: req.method,
        path: req.originalUrl,
        route,
        status: res.statusCode,
        durationMs: Math.round(seconds * 1e5) / 100,
      });
    });
    next();
  }

  async function metricsHandler(req, res) {
    res.set('Content-Type', registry.contentType);
    res.send(await registry.metrics());
  }

  return { registry, middleware, metricsHandler };
}

function defaultLogger() {
  if (process.env.NODE_ENV === 'test' || process.env.LOG_LEVEL === 'silent') return () => {};
  return (entry) => console.log(JSON.stringify({ time: new Date().toISOString(), ...entry }));
}

module.exports = { createObservability };
