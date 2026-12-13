const API = '/api/students';
const $ = (id) => document.getElementById(id);
const fields = ['name', 'email', 'enrollmentNo', 'program', 'semester'];

function showMessage(text, isError = false) {
  const el = $('message');
  el.textContent = text;
  el.className = isError ? 'error' : 'success';
}

async function request(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (res.status === 204) return null;
  const body = await res.json();
  if (!res.ok) {
    throw new Error(body.errors ? body.errors.join('; ') : body.error || `HTTP ${res.status}`);
  }
  return body;
}

function cell(text) {
  const td = document.createElement('td');
  td.textContent = text;
  return td;
}

function renderStudents(students) {
  const tbody = $('student-rows');
  tbody.replaceChildren();
  for (const s of students) {
    const tr = document.createElement('tr');
    tr.append(cell(s.id), cell(s.name), cell(s.email), cell(s.enrollmentNo), cell(s.program), cell(s.semester));

    const actions = document.createElement('td');
    actions.className = 'row-actions';
    const edit = document.createElement('button');
    edit.textContent = 'Edit';
    edit.className = 'secondary';
    edit.addEventListener('click', () => startEdit(s));
    const del = document.createElement('button');
    del.textContent = 'Delete';
    del.className = 'danger';
    del.addEventListener('click', () => deleteStudent(s));
    actions.append(edit, del);
    tr.append(actions);
    tbody.append(tr);
  }
  $('count').textContent = `(${students.length})`;
  $('empty').hidden = students.length > 0;
}

async function loadStudents() {
  const q = $('search').value.trim();
  try {
    renderStudents(await request(q ? `${API}?q=${encodeURIComponent(q)}` : API));
  } catch (err) {
    showMessage(`Could not load students: ${err.message}`, true);
  }
}

function resetForm() {
  $('student-form').reset();
  $('student-id').value = '';
  $('form-title').textContent = 'Add a student';
  $('submit-btn').textContent = 'Add student';
  $('cancel-btn').hidden = true;
}

function startEdit(student) {
  $('student-id').value = student.id;
  for (const f of fields) $(f).value = student[f];
  $('form-title').textContent = `Update student #${student.id}`;
  $('submit-btn').textContent = 'Save changes';
  $('cancel-btn').hidden = false;
  $('name').focus();
}

async function deleteStudent(student) {
  if (!confirm(`Delete ${student.name}?`)) return;
  try {
    await request(`${API}/${student.id}`, { method: 'DELETE' });
    showMessage(`Deleted ${student.name}.`);
    if ($('student-id').value === String(student.id)) resetForm();
    await loadStudents();
  } catch (err) {
    showMessage(err.message, true);
  }
}

$('student-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const payload = Object.fromEntries(fields.map((f) => [f, $(f).value]));
  payload.semester = Number(payload.semester);
  const id = $('student-id').value;
  try {
    if (id) {
      const s = await request(`${API}/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
      showMessage(`Updated ${s.name}.`);
    } else {
      const s = await request(API, { method: 'POST', body: JSON.stringify(payload) });
      showMessage(`Added ${s.name}.`);
    }
    resetForm();
    await loadStudents();
  } catch (err) {
    showMessage(err.message, true);
  }
});

let searchTimer;
$('search').addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadStudents, 250);
});

$('cancel-btn').addEventListener('click', () => {
  resetForm();
  showMessage('');
});

fetch('/health')
  .then((r) => r.json())
  .then((h) => { $('version').textContent = `v${h.version} · ${h.storage}`; })
  .catch(() => { $('version').textContent = 'offline'; });

loadStudents();
