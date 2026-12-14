const request = require('supertest');
const { createApp } = require('../src/app');
const { createMemoryStore } = require('../src/store/memoryStore');

const student = {
  name: 'Ayesha Khan',
  email: 'ayesha@example.com',
  enrollmentNo: '02-131232-001',
  program: 'BSE',
  semester: 7,
};

describe('Monitoring: GET /metrics', () => {
  test('exposes Prometheus metrics in text format', async () => {
    const app = createApp({ store: createMemoryStore(), version: 'test' });
    const res = await request(app).get('/metrics');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/plain/);
    expect(res.text).toContain('# TYPE http_requests_total counter');
    expect(res.text).toContain('# TYPE http_request_duration_seconds histogram');
    expect(res.text).toContain('process_cpu_seconds_total');
  });

  test('counts requests by method, route pattern and status', async () => {
    const app = createApp({ store: createMemoryStore(), version: 'test' });
    await request(app).post('/api/students').send(student).expect(201);
    await request(app).get('/api/students/1').expect(200);
    await request(app).get('/api/students/99').expect(404);

    const { text } = await request(app).get('/metrics');
    expect(text).toMatch(/http_requests_total\{[^}]*method="POST",route="\/api\/students",status="201"[^}]*\} 1/);
    expect(text).toMatch(/http_requests_total\{[^}]*method="GET",route="\/api\/students\/:id",status="200"[^}]*\} 1/);
    expect(text).toMatch(/http_requests_total\{[^}]*method="GET",route="\/api\/students\/:id",status="404"[^}]*\} 1/);
  });

  test('reports the number of students and database status', async () => {
    const app = createApp({ store: createMemoryStore(), version: 'test' });
    await request(app).post('/api/students').send(student).expect(201);
    const { text } = await request(app).get('/metrics');
    expect(text).toMatch(/students_total\{[^}]*\} 1/);
    expect(text).toMatch(/app_database_up\{[^}]*\} 1/);
  });

  test('reports the database as down when the store cannot be reached', async () => {
    const store = createMemoryStore();
    store.ping = async () => { throw new Error('connection refused'); };
    const app = createApp({ store, version: 'test' });
    const { text } = await request(app).get('/metrics');
    expect(text).toMatch(/app_database_up\{[^}]*\} 0/);
  });
});

describe('Logging: structured request logs', () => {
  test('writes one JSON-ready entry per request with method, route, status and duration', async () => {
    const entries = [];
    const app = createApp({ store: createMemoryStore(), version: 'test', log: (e) => entries.push(e) });
    await request(app).get('/api/students/abc').expect(400);

    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      level: 'warn',
      msg: 'request',
      method: 'GET',
      path: '/api/students/abc',
      status: 400,
    });
    expect(typeof entries[0].durationMs).toBe('number');
  });
});
