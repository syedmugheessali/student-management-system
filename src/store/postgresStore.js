const { Pool } = require('pg');
const { ConflictError } = require('../errors');

const COLUMNS = `id, name, email, enrollment_no AS "enrollmentNo", program, semester,
  created_at AS "createdAt", updated_at AS "updatedAt"`;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** PostgreSQL-backed student store used when DATABASE_URL is set. */
function createPostgresStore(connectionString) {
  // Fail fast when the database is unreachable, so /health and /metrics answer within
  // Prometheus's scrape timeout instead of hanging on a connection attempt.
  const pool = new Pool({ connectionString, connectionTimeoutMillis: 2000 });

  // An idle client loses its connection when PostgreSQL restarts or stops. Without this
  // listener the pool's 'error' event is unhandled and crashes the whole Node.js process.
  pool.on('error', (err) => {
    console.error(JSON.stringify({ time: new Date().toISOString(), level: 'error', msg: 'database connection lost', error: err.message }));
  });

  const rethrow = (err) => {
    if (err.code === '23505') {
      throw new ConflictError('A student with this email or enrollment number already exists');
    }
    throw err;
  };

  return {
    name: 'postgres',
    pool,

    // Creates the schema, retrying while the database container starts up.
    async init({ retries = 15, delayMs = 2000 } = {}) {
      for (let attempt = 1; ; attempt++) {
        try {
          await pool.query(`
            CREATE TABLE IF NOT EXISTS students (
              id            SERIAL PRIMARY KEY,
              name          VARCHAR(100) NOT NULL,
              email         VARCHAR(255) NOT NULL UNIQUE,
              enrollment_no VARCHAR(50)  NOT NULL UNIQUE,
              program       VARCHAR(100) NOT NULL,
              semester      SMALLINT     NOT NULL CHECK (semester BETWEEN 1 AND 8),
              created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
              updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
            )`);
          return;
        } catch (err) {
          if (attempt >= retries) throw err;
          console.log(`Database not ready (attempt ${attempt}/${retries}): ${err.message}`);
          await sleep(delayMs);
        }
      }
    },

    async ping() {
      await pool.query('SELECT 1');
    },

    async list() {
      const { rows } = await pool.query(`SELECT ${COLUMNS} FROM students ORDER BY id`);
      return rows;
    },

    async get(id) {
      const { rows } = await pool.query(`SELECT ${COLUMNS} FROM students WHERE id = $1`, [id]);
      return rows[0] || null;
    },

    async create(s) {
      try {
        const { rows } = await pool.query(
          `INSERT INTO students (name, email, enrollment_no, program, semester)
           VALUES ($1, $2, $3, $4, $5) RETURNING ${COLUMNS}`,
          [s.name, s.email, s.enrollmentNo, s.program, s.semester],
        );
        return rows[0];
      } catch (err) {
        return rethrow(err);
      }
    },

    async update(id, s) {
      try {
        const { rows } = await pool.query(
          `UPDATE students
              SET name = $1, email = $2, enrollment_no = $3, program = $4, semester = $5,
                  updated_at = NOW()
            WHERE id = $6 RETURNING ${COLUMNS}`,
          [s.name, s.email, s.enrollmentNo, s.program, s.semester, id],
        );
        return rows[0] || null;
      } catch (err) {
        return rethrow(err);
      }
    },

    async remove(id) {
      const { rowCount } = await pool.query('DELETE FROM students WHERE id = $1', [id]);
      return rowCount > 0;
    },

    async close() {
      await pool.end();
    },
  };
}

module.exports = { createPostgresStore };
