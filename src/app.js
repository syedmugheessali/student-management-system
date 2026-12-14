const path = require('path');
const express = require('express');
const { validateStudent, parseId } = require('./validation');
const { ConflictError } = require('./errors');
const { createObservability } = require('./observability');
const pkg = require('../package.json');

function createApp({ store, version = process.env.APP_VERSION || pkg.version, log }) {
  const app = express();
  app.disable('x-powered-by');

  // Monitoring and logging: Prometheus metrics + one JSON log line per request
  const observability = createObservability({ store, version, log });
  app.use(observability.middleware);
  app.get('/metrics', observability.metricsHandler);

  app.use(express.json());
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.get('/health', async (req, res) => {
    let db = 'up';
    try {
      await store.ping();
    } catch {
      db = 'down';
    }
    res.status(db === 'up' ? 200 : 503).json({
      status: db === 'up' ? 'ok' : 'degraded',
      version,
      storage: store.name,
      database: db,
    });
  });

  const router = express.Router();

  // Resolve and validate the :id route parameter once for every route that uses it.
  router.param('id', (req, res, next, value) => {
    const id = parseId(value);
    if (!id) return res.status(400).json({ error: 'id must be a positive integer' });
    req.studentId = id;
    return next();
  });

  // View all students, optionally filtered with ?q= (name, email or enrollment no.)
  router.get('/', async (req, res) => {
    const students = await store.list();
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    if (!q) return res.json(students);
    return res.json(students.filter((s) =>
      [s.name, s.email, s.enrollmentNo].some((v) => v.toLowerCase().includes(q))));
  });

  // View one student
  router.get('/:id', async (req, res) => {
    const student = await store.get(req.studentId);
    if (!student) return res.status(404).json({ error: 'Student not found' });
    return res.json(student);
  });

  // Add a student
  router.post('/', async (req, res) => {
    const { valid, errors, data } = validateStudent(req.body);
    if (!valid) return res.status(400).json({ errors });
    const student = await store.create(data);
    return res.status(201).json(student);
  });

  // Update student information
  router.put('/:id', async (req, res) => {
    const { valid, errors, data } = validateStudent(req.body);
    if (!valid) return res.status(400).json({ errors });
    const student = await store.update(req.studentId, data);
    if (!student) return res.status(404).json({ error: 'Student not found' });
    return res.json(student);
  });

  // Delete a student
  router.delete('/:id', async (req, res) => {
    const removed = await store.remove(req.studentId);
    if (!removed) return res.status(404).json({ error: 'Student not found' });
    return res.status(204).end();
  });

  app.use('/api/students', router);

  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof ConflictError) return res.status(409).json({ error: err.message });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Malformed JSON body' });
    console.error(err);
    return res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

module.exports = { createApp };
