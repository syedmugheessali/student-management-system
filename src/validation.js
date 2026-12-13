const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const text = (value) => (typeof value === 'string' ? value.trim() : '');

/**
 * Validates and normalises a student payload.
 * Returns { valid, errors, data } where data is the cleaned student.
 */
function validateStudent(input) {
  const source = input && typeof input === 'object' ? input : {};
  const data = {
    name: text(source.name),
    email: text(source.email).toLowerCase(),
    enrollmentNo: text(source.enrollmentNo),
    program: text(source.program),
    semester: Number(source.semester),
  };

  const errors = [];
  if (data.name.length < 2 || data.name.length > 100) {
    errors.push('name must be between 2 and 100 characters');
  }
  if (!EMAIL_RE.test(data.email)) {
    errors.push('email must be a valid email address');
  }
  if (!data.enrollmentNo) {
    errors.push('enrollmentNo is required');
  }
  if (!data.program) {
    errors.push('program is required');
  }
  if (!Number.isInteger(data.semester) || data.semester < 1 || data.semester > 8) {
    errors.push('semester must be a whole number from 1 to 8');
  }

  return { valid: errors.length === 0, errors, data };
}

/** Parses a route id; returns a positive integer or null. */
function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

module.exports = { validateStudent, parseId };
