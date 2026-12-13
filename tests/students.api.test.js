const request = require('supertest');
const { createApp } = require('../src/app');
const { createMemoryStore } = require('../src/store/memoryStore');

const validStudent = {
  name: 'Ayesha Khan',
  email: 'ayesha@example.com',
  enrollmentNo: '02-131232-001',
  program: 'BSE',
  semester: 7,
};

let app;

beforeEach(() => {
  app = createApp({ store: createMemoryStore(), version: 'test' });
});

describe('GET /health', () => {
  test('reports the service as healthy with version and storage', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', version: 'test', storage: 'memory', database: 'up' });
  });
});

describe('Add a student (POST /api/students)', () => {
  test('creates a student and returns 201 with the new record', async () => {
    const res = await request(app).post('/api/students').send(validStudent);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ id: 1, ...validStudent });
    expect(res.body.createdAt).toBeDefined();
  });

  test('rejects an invalid student with 400 and a list of errors', async () => {
    const res = await request(app)
      .post('/api/students')
      .send({ name: 'A', email: 'not-an-email', semester: 12 });
    expect(res.status).toBe(400);
    expect(res.body.errors).toEqual(
      expect.arrayContaining([
        'name must be between 2 and 100 characters',
        'email must be a valid email address',
        'enrollmentNo is required',
        'program is required',
        'semester must be a whole number from 1 to 8',
      ]),
    );
  });

  test('rejects a duplicate email with 409', async () => {
    await request(app).post('/api/students').send(validStudent).expect(201);
    const res = await request(app)
      .post('/api/students')
      .send({ ...validStudent, enrollmentNo: '02-131232-999' });
    expect(res.status).toBe(409);
  });

  test('rejects malformed JSON with 400', async () => {
    const res = await request(app)
      .post('/api/students')
      .set('Content-Type', 'application/json')
      .send('{"name": ');
    expect(res.status).toBe(400);
  });
});

describe('View students (GET /api/students)', () => {
  test('returns an empty list when there are no students', async () => {
    const res = await request(app).get('/api/students');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  test('returns every student that was added', async () => {
    await request(app).post('/api/students').send(validStudent);
    await request(app)
      .post('/api/students')
      .send({ ...validStudent, email: 'bilal@example.com', enrollmentNo: '02-131232-002', name: 'Bilal Ahmed' });

    const res = await request(app).get('/api/students');
    expect(res.status).toBe(200);
    expect(res.body.map((s) => s.name)).toEqual(['Ayesha Khan', 'Bilal Ahmed']);
  });

  test('returns a single student by id, or 404 when missing', async () => {
    await request(app).post('/api/students').send(validStudent);
    await request(app).get('/api/students/1').expect(200);
    await request(app).get('/api/students/42').expect(404);
  });

  test('filters students with ?q= by name, email or enrollment no.', async () => {
    await request(app).post('/api/students').send(validStudent);
    await request(app)
      .post('/api/students')
      .send({ ...validStudent, email: 'bilal@example.com', enrollmentNo: '02-131232-002', name: 'Bilal Ahmed' });

    const byName = await request(app).get('/api/students?q=bilal');
    expect(byName.body.map((s) => s.name)).toEqual(['Bilal Ahmed']);

    const byEnrollment = await request(app).get('/api/students?q=232-001');
    expect(byEnrollment.body.map((s) => s.name)).toEqual(['Ayesha Khan']);

    const none = await request(app).get('/api/students?q=zzz');
    expect(none.body).toEqual([]);
  });

  test('rejects a non-numeric id with 400', async () => {
    await request(app).get('/api/students/abc').expect(400);
  });
});

describe('Update a student (PUT /api/students/:id)', () => {
  test('updates the student information', async () => {
    await request(app).post('/api/students').send(validStudent);
    const res = await request(app)
      .put('/api/students/1')
      .send({ ...validStudent, program: 'BSCS', semester: 8 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: 1, program: 'BSCS', semester: 8 });

    const check = await request(app).get('/api/students/1');
    expect(check.body.program).toBe('BSCS');
  });

  test('returns 404 for an unknown student', async () => {
    await request(app).put('/api/students/99').send(validStudent).expect(404);
  });

  test('returns 400 when the update is invalid', async () => {
    await request(app).post('/api/students').send(validStudent);
    await request(app).put('/api/students/1').send({ ...validStudent, email: 'bad' }).expect(400);
  });
});

describe('Delete a student (DELETE /api/students/:id)', () => {
  test('deletes the student so it can no longer be found', async () => {
    await request(app).post('/api/students').send(validStudent);
    await request(app).delete('/api/students/1').expect(204);
    await request(app).get('/api/students/1').expect(404);
    const list = await request(app).get('/api/students');
    expect(list.body).toHaveLength(0);
  });

  test('returns 404 when deleting an unknown student', async () => {
    await request(app).delete('/api/students/7').expect(404);
  });
});

describe('Unknown API routes', () => {
  test('return 404 JSON', async () => {
    const res = await request(app).get('/api/unknown');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Not found' });
  });
});
