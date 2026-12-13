const { ConflictError } = require('../errors');

/**
 * In-memory student store. Used for local development without a database
 * and for the automated test suite.
 */
function createMemoryStore() {
  const students = new Map();
  let nextId = 1;

  const copy = (student) => (student ? { ...student } : null);

  const assertUnique = (data, ignoreId) => {
    for (const s of students.values()) {
      if (s.id === ignoreId) continue;
      if (s.email === data.email || s.enrollmentNo === data.enrollmentNo) {
        throw new ConflictError('A student with this email or enrollment number already exists');
      }
    }
  };

  return {
    name: 'memory',

    async init() {},

    async ping() {},

    async list() {
      return [...students.values()].map(copy);
    },

    async get(id) {
      return copy(students.get(id));
    },

    async create(data) {
      assertUnique(data);
      const now = new Date().toISOString();
      const student = { id: nextId++, ...data, createdAt: now, updatedAt: now };
      students.set(student.id, student);
      return copy(student);
    },

    async update(id, data) {
      const existing = students.get(id);
      if (!existing) return null;
      assertUnique(data, id);
      const updated = { ...existing, ...data, id, updatedAt: new Date().toISOString() };
      students.set(id, updated);
      return copy(updated);
    },

    async remove(id) {
      return students.delete(id);
    },

    async close() {},
  };
}

module.exports = { createMemoryStore };
