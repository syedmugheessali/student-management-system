const { validateStudent, parseId } = require('../src/validation');

describe('validateStudent', () => {
  test('accepts a valid student and normalises the fields', () => {
    const { valid, errors, data } = validateStudent({
      name: '  Ayesha Khan ',
      email: ' Ayesha@Example.COM ',
      enrollmentNo: '02-131232-001',
      program: 'BSE',
      semester: '7',
    });
    expect(valid).toBe(true);
    expect(errors).toEqual([]);
    expect(data).toEqual({
      name: 'Ayesha Khan',
      email: 'ayesha@example.com',
      enrollmentNo: '02-131232-001',
      program: 'BSE',
      semester: 7,
    });
  });

  test('reports every missing field for an empty payload', () => {
    const { valid, errors } = validateStudent(undefined);
    expect(valid).toBe(false);
    expect(errors).toHaveLength(5);
  });

  test.each([0, 9, 2.5, 'abc'])('rejects semester %p', (semester) => {
    const { errors } = validateStudent({
      name: 'Valid Name',
      email: 'valid@example.com',
      enrollmentNo: 'X1',
      program: 'BSE',
      semester,
    });
    expect(errors).toEqual(['semester must be a whole number from 1 to 8']);
  });
});

describe('parseId', () => {
  test('parses positive integers and rejects everything else', () => {
    expect(parseId('5')).toBe(5);
    expect(parseId('0')).toBeNull();
    expect(parseId('-1')).toBeNull();
    expect(parseId('1.5')).toBeNull();
    expect(parseId('abc')).toBeNull();
  });
});
