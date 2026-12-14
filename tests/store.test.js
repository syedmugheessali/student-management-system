const { createStore } = require('../src/store');
const { createMemoryStore } = require('../src/store/memoryStore');
const { ConflictError } = require('../src/errors');

const student = {
  name: 'Ayesha Khan',
  email: 'ayesha@example.com',
  enrollmentNo: '02-131232-001',
  program: 'BSE',
  semester: 7,
};

describe('createStore', () => {
  test('uses in-memory storage when DATABASE_URL is not set', () => {
    expect(createStore({}).name).toBe('memory');
  });

  test('uses PostgreSQL storage when DATABASE_URL is set', async () => {
    const store = createStore({ DATABASE_URL: 'postgres://user:pass@localhost:5432/db' });
    expect(store.name).toBe('postgres');
    // a lost database connection must be handled, not crash the process
    expect(store.pool.listenerCount('error')).toBeGreaterThan(0);
    await store.close();
  });
});

describe('memory store', () => {
  test('assigns incrementing ids', async () => {
    const store = createMemoryStore();
    const a = await store.create(student);
    const b = await store.create({ ...student, email: 'b@example.com', enrollmentNo: '2' });
    expect([a.id, b.id]).toEqual([1, 2]);
  });

  test('returns copies so callers cannot mutate stored data', async () => {
    const store = createMemoryStore();
    const created = await store.create(student);
    created.name = 'Changed';
    expect((await store.get(created.id)).name).toBe('Ayesha Khan');
  });

  test('throws ConflictError for a duplicate enrollment number', async () => {
    const store = createMemoryStore();
    await store.create(student);
    await expect(store.create({ ...student, email: 'other@example.com' })).rejects.toBeInstanceOf(ConflictError);
  });

  test('allows a student to keep their own email when updating', async () => {
    const store = createMemoryStore();
    const created = await store.create(student);
    const updated = await store.update(created.id, { ...student, semester: 8 });
    expect(updated.semester).toBe(8);
  });
});
