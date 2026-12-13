const { createMemoryStore } = require('./memoryStore');

/** Picks PostgreSQL when DATABASE_URL is configured, otherwise in-memory storage. */
function createStore(env = process.env) {
  if (env.DATABASE_URL) {
    const { createPostgresStore } = require('./postgresStore');
    return createPostgresStore(env.DATABASE_URL);
  }
  return createMemoryStore();
}

module.exports = { createStore };
