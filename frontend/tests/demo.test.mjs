import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { demoApi as api } from '../src/demo/api.js';
class Storage {
  values = new Map();
  getItem(key) {
    return this.values.get(key) ?? null;
  }
  setItem(key, value) {
    this.values.set(key, String(value));
  }
  removeItem(key) {
    this.values.delete(key);
  }
}
beforeEach(() => {
  globalThis.localStorage = new Storage();
  globalThis.sessionStorage = new Storage();
});
const login = (username) =>
  api('login/', { method: 'POST', body: { username, password: 'StudyDemo2026!' } });
const reject = (promise, pattern) => assert.rejects(promise, pattern);
function solution(text) {
  const data = new FormData();
  data.set('text', text);
  return data;
}
const create = (overrides = {}) =>
  api('tasks/', {
    method: 'POST',
    body: {
      title: 'Проверка демоверсии',
      description: 'Подготовить решение',
      course: 2,
      study_group: 1,
      due_at: new Date(Date.now() + 86400000).toISOString(),
      status: 'published',
      allow_late: true,
      ...overrides,
    },
  });
test('login validates demo credentials and logout clears only the session', async () => {
  assert.equal((await api('session/')).user, null);
  await reject(
    api('login/', { method: 'POST', body: { username: 'student', password: 'wrong' } }),
    /Неверный/,
  );
  await login('student');
  assert.equal((await api('session/')).user.role, 'student');
  await api('tasks/');
  await api('logout/', { method: 'POST' });
  assert.equal((await api('session/')).user, null);
  assert.equal(localStorage.values.size, 1);
  await reject(api('tasks/'), /Войдите/);
});
test('returned work can be resubmitted once, then accepted with both reviews retained', async () => {
  await login('student');
  const sent = await api('tasks/2/submit/', {
    method: 'POST',
    body: solution('Исправленная модель'),
  });
  assert.equal(sent.revision, 2);
  assert.equal(sent.status, 'submitted');
  await reject(
    api('tasks/2/submit/', { method: 'POST', body: solution('Повтор') }),
    /после возврата/,
  );
  await login('teacher');
  await reject(
    api(`submissions/${sent.id}/review/`, {
      method: 'POST',
      body: { decision: 'returned', comment: '' },
    }),
    /исправить/,
  );
  await api(`submissions/${sent.id}/review/`, {
    method: 'POST',
    body: { decision: 'accepted', comment: 'Зачтено' },
  });
  await login('student');
  const task = (await api('tasks/')).find((t) => t.id === 2);
  assert.equal(task.my_submission.status, 'accepted');
  assert.equal(task.my_submission.reviews.length, 2);
  assert.deepEqual(
    task.my_submission.reviews.map((r) => r.revision),
    [2, 1],
  );
  await login('teacher');
  await reject(
    api(`submissions/${sent.id}/review/`, { method: 'POST', body: { decision: 'accepted' } }),
    /уже проверена/,
  );
});
test('roles see their own groups, courses and submissions', async () => {
  await login('student3');
  assert.equal((await api('tasks/')).length, 0);
  await login('student2');
  assert.ok((await api('submissions/')).every((s) => s.student === 4));
  await login('teacher2');
  assert.ok((await api('tasks/')).every((t) => t.course === 4));
  await reject(
    api('submissions/1/review/', { method: 'POST', body: { decision: 'accepted' } }),
    /недоступна/,
  );
  await reject(create(), /своим дисциплинам/);
  await login('student');
  await reject(create(), /преподавателю/);
});
test('new teacher task is visible to the student and draft is hidden', async () => {
  await login('teacher');
  const task = await create();
  await login('student');
  assert.ok((await api('tasks/')).some((t) => t.id === task.id));
  await login('teacher');
  await api(`tasks/${task.id}/`, { method: 'PATCH', body: { status: 'draft' } });
  await login('student');
  assert.ok(!(await api('tasks/')).some((t) => t.id === task.id));
});
test('task with work is archived rather than deleted, course cannot change', async () => {
  await login('teacher');
  await reject(api('tasks/1/', { method: 'DELETE' }), /есть работы/);
  await reject(api('tasks/1/', { method: 'PATCH', body: { course: 2 } }), /Нельзя менять/);
  await api('tasks/1/', { method: 'PATCH', body: { status: 'archived' } });
  await login('student');
  assert.equal((await api('tasks/')).find((t) => t.id === 1).status, 'archived');
  await reject(api('tasks/1/submit/', { method: 'POST', body: solution('Ответ') }), /закрыт/);
});
test('empty, invalid file and expired submissions are rejected', async () => {
  await login('teacher');
  const t = await create({
    due_at: new Date(Date.now() - 86400000).toISOString(),
    allow_late: false,
  });
  await login('student');
  await reject(api(`tasks/${t.id}/submit/`, { method: 'POST', body: solution('Поздно') }), /истёк/);
  await reject(api('tasks/2/submit/', { method: 'POST', body: solution('') }), /Добавьте текст/);
  const body = solution('Файл');
  body.set('file', new File(['test'], 'bad.exe'));
  await reject(api('tasks/2/submit/', { method: 'POST', body }), /Допустимы/);
  body.set('file', new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'big.txt'));
  await reject(api('tasks/2/submit/', { method: 'POST', body }), /10 МБ/);
});
test('saved changes persist across role switches and input is returned as plain text', async () => {
  await login('teacher');
  const task = await create({ title: '<script>test</script>' });
  await api('logout/', { method: 'POST' });
  await login('student');
  const read = (await api('tasks/')).find((t) => t.id === task.id);
  assert.equal(read.title, '<script>test</script>');
  await login('teacher');
  await api(`tasks/${task.id}/`, { method: 'DELETE' });
  assert.ok(!(await api('tasks/')).some((t) => t.id === task.id));
});
