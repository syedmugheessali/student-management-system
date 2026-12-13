#!/usr/bin/env node
/**
 * End-to-end smoke test against a running deployment.
 * Exercises all four functions: add, view, update and delete a student.
 *
 * Usage: node scripts/smoke-test.js [baseUrl]   (default http://localhost:8080)
 */
const base = (process.argv[2] || process.env.BASE_URL || 'http://localhost:8080').replace(/\/$/, '');

async function call(method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

function check(condition, message) {
  if (!condition) throw new Error(`FAILED: ${message}`);
  console.log(`  ok  ${message}`);
}

async function waitForHealth(retries = 30) {
  for (let i = 1; i <= retries; i++) {
    try {
      const res = await call('GET', '/health');
      if (res.status === 200) return res.body;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error(`Application at ${base} did not become healthy`);
}

async function main() {
  console.log(`Smoke testing ${base}`);
  const health = await waitForHealth();
  check(health.status === 'ok', `health is ok (version ${health.version}, storage ${health.storage})`);

  const tag = Date.now();
  const student = {
    name: 'Smoke Test Student',
    email: `smoke-${tag}@example.com`,
    enrollmentNo: `SMOKE-${tag}`,
    program: 'BSE',
    semester: 7,
  };

  const created = await call('POST', '/api/students', student);
  check(created.status === 201, `1. add student -> 201 (id ${created.body && created.body.id})`);
  const id = created.body.id;

  const list = await call('GET', '/api/students');
  check(list.status === 200 && list.body.some((s) => s.id === id), '2. view all students includes the new student');

  const updated = await call('PUT', `/api/students/${id}`, { ...student, semester: 8, program: 'BSCS' });
  check(updated.status === 200 && updated.body.semester === 8, '3. update student -> semester 8, program BSCS');

  const removed = await call('DELETE', `/api/students/${id}`);
  check(removed.status === 204, '4. delete student -> 204');

  const gone = await call('GET', `/api/students/${id}`);
  check(gone.status === 404, '   deleted student is no longer found');

  console.log('Smoke test passed');
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
