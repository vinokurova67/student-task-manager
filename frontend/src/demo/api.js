// Локальные данные публичной демонстрации. Серверный API используется в обычной сборке.
const DATA_KEY = 'study-tasks:pages:v1';
const SESSION_KEY = 'study-tasks:pages:user';
const PASSWORD = 'StudyDemo2026!';
const now = () => new Date().toISOString();
const day = (offset) => new Date(Date.now() + offset * 86400000).toISOString();
const users = [
  { id: 1, username: 'teacher', name: 'Анна Соколова', role: 'teacher' },
  { id: 2, username: 'teacher2', name: 'Павел Морозов', role: 'teacher' },
  { id: 3, username: 'student', name: 'Александра Лебедева', role: 'student', study_group: 1 },
  { id: 4, username: 'student2', name: 'Михаил Орлов', role: 'student', study_group: 1 },
  { id: 5, username: 'student3', name: 'Мария Белова', role: 'student', study_group: 2 },
  { id: 6, username: 'admin', name: 'Администратор Системы', role: 'admin', is_staff: true },
];
const groups = [
  { id: 1, name: 'ДЭ 22-24' },
  { id: 2, name: 'ДЭ 23-25' },
];
const courses = [
  { id: 1, name: 'Проектирование информационных систем', teacher: 1 },
  { id: 2, name: 'Базы данных', teacher: 1 },
  { id: 3, name: 'Веб-разработка', teacher: 1 },
  { id: 4, name: 'Программирование', teacher: 2 },
];
function initialData() {
  const examples = [
    [
      'Описание предметной области',
      1,
      2,
      'Опишите пользователей, проблему, границы автоматизации и не менее трёх пользовательских сценариев. Результат оформите в Markdown.',
    ],
    [
      'Логическая модель базы данных',
      2,
      4,
      'Разработайте ER-диаграмму: укажите сущности, первичные и внешние ключи, кратности связей. Подготовьте словарь данных и ограничения целостности.',
    ],
    [
      'Вёрстка страницы личного кабинета',
      3,
      6,
      'Создайте адаптивную страницу личного кабинета студента. Добавьте задания, сроки и состояния. Прикрепите архив исходников.',
    ],
    [
      'Запросы с группировкой',
      2,
      -2,
      'Составьте SQL-запросы с GROUP BY, HAVING и агрегатными функциями. Объясните полученный результат.',
    ],
    [
      'Модель бизнес-процесса BPMN',
      1,
      8,
      'Постройте BPMN процесса отправки и проверки работы. Покажите основной сценарий и возврат на доработку.',
    ],
    [
      'Обработка текстовых файлов',
      4,
      3,
      'Напишите программу Python для чтения файла, подсчёта строк и поиска наиболее частого слова. Обработайте пустой ввод и отсутствие файла.',
    ],
    ['Итоговая презентация проекта', 1, 12, 'Подготовить демонстрацию проекта и ответы на вопросы'],
  ];
  const tasks = examples.map(([title, course, days, description], i) => ({
    id: i + 1,
    title,
    course,
    description,
    study_group: 1,
    due_at: day(days),
    allow_late: true,
    status: i === 6 ? 'draft' : 'published',
    created_at: now(),
    updated_at: now(),
  }));
  const submissions = [
    [
      1,
      3,
      'submitted',
      'Предметная область: учёт учебных заданий группы. Пользователи: студент, преподаватель, администратор.',
    ],
    [2, 3, 'returned', 'Выделены сущности: группа, дисциплина, задание, работа и проверка.'],
    [3, 3, 'accepted', 'Кабинет свёрстан. Предусмотрены список заданий и адаптивное меню.'],
    [1, 4, 'submitted', 'Описание предметной области и пользовательских сценариев подготовлено.'],
  ].map(([task, student, status, text], i) => ({
    id: i + 1,
    task,
    student,
    status,
    text,
    revision: 1,
    submitted_at: now(),
    updated_at: now(),
    original_filename: '',
    file_key: null,
    reviews:
      status === 'submitted'
        ? []
        : [
            {
              id: i + 1,
              reviewer_name: 'Анна Соколова',
              decision: status,
              revision: 1,
              created_at: now(),
              comment:
                status === 'returned'
                  ? 'Добавьте кратности связей и ограничения уникальности'
                  : 'Работа соответствует условию. Зачтено',
            },
          ],
  }));
  return { tasks, submissions };
}
function read() {
  try {
    const value = JSON.parse(localStorage.getItem(DATA_KEY));
    if (value && Array.isArray(value.tasks) && Array.isArray(value.submissions)) return value;
  } catch {
    /* Повреждённые или отсутствующие демоданные заменяются примерами. */
  }
  const value = initialData();
  save(value);
  return value;
}
function save(value) {
  try {
    localStorage.setItem(DATA_KEY, JSON.stringify(value));
  } catch {
    throw new Error(
      'Не удалось сохранить демоданные. Разрешите хранилище браузера или освободите место',
    );
  }
}
function currentUser() {
  return users.find((u) => u.id === Number(sessionStorage.getItem(SESSION_KEY))) || null;
}
function userData(u) {
  return u
    ? {
        ...u,
        is_staff: Boolean(u.is_staff),
        study_group: u.study_group || null,
        group_name: groups.find((g) => g.id === u.study_group)?.name || null,
      }
    : null;
}
const allowedTask = (t, u) =>
  u.role === 'admin' ||
  (u.role === 'teacher'
    ? courses.find((c) => c.id === t.course)?.teacher === u.id
    : t.study_group === u.study_group && ['published', 'archived'].includes(t.status));
const allowedSubmission = (s, u, db) =>
  u.role === 'student'
    ? s.student === u.id
    : allowedTask(
        db.tasks.find((t) => t.id === s.task),
        u,
      );
function assert(value, message) {
  if (!value) throw new Error(message);
}
const urls = new Map();
let filesPromise;
function filesDb() {
  if (!filesPromise)
    filesPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open('study-tasks-pages-files', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('files');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error('Файловое хранилище браузера недоступно'));
    });
  return filesPromise;
}
async function fileOp(mode, action) {
  const db = await filesDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('files', mode);
    const request = action(tx.objectStore('files'));
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = tx.onabort = () =>
      reject(new Error('Не удалось сохранить или прочитать файл в браузере'));
  });
}
async function downloadUrl(key) {
  if (!key) return null;
  if (!urls.has(key)) {
    const blob = await fileOp('readonly', (s) => s.get(key));
    if (!blob) return null;
    urls.set(key, URL.createObjectURL(blob));
  }
  return urls.get(key);
}
async function submissionData(s, db) {
  const t = db.tasks.find((t) => t.id === s.task);
  const student = users.find((u) => u.id === s.student);
  return {
    ...s,
    task_title: t.title,
    course_name: courses.find((c) => c.id === t.course).name,
    student_name: student.name,
    group_name: userData(student).group_name,
    is_late: new Date(s.submitted_at) > new Date(t.due_at),
    download_url: await downloadUrl(s.file_key),
    reviews: [...s.reviews].reverse(),
  };
}
async function taskData(t, u, db) {
  const course = courses.find((c) => c.id === t.course);
  const subs = db.submissions.filter((s) => s.task === t.id);
  const own = subs.find((s) => s.student === u.id);
  return {
    ...t,
    course_name: course.name,
    teacher_name: users.find((u) => u.id === course.teacher).name,
    group_name: groups.find((g) => g.id === t.study_group).name,
    is_overdue: new Date(t.due_at) < new Date(),
    my_submission: u.role === 'student' && own ? await submissionData(own, db) : null,
    counts:
      u.role === 'student'
        ? null
        : {
            total: subs.length,
            submitted: subs.filter((s) => s.status === 'submitted').length,
            accepted: subs.filter((s) => s.status === 'accepted').length,
            students: users.filter((u) => u.role === 'student' && u.study_group === t.study_group)
              .length,
          },
  };
}
export async function demoApi(path, { method = 'GET', body } = {}) {
  const url = new URL(path, 'https://demo.invalid/');
  const route = url.pathname.replace(/^\//, '');
  if (route === 'session/' && method === 'GET') return { user: userData(currentUser()) };
  if (route === 'login/' && method === 'POST') {
    const user = users.find((u) => u.username === body.username);
    assert(user && body.password === PASSWORD, 'Неверный логин или пароль');
    sessionStorage.setItem(SESSION_KEY, String(user.id));
    return { user: userData(user) };
  }
  if (route === 'logout/' && method === 'POST') {
    sessionStorage.removeItem(SESSION_KEY);
    return { detail: 'Вы вышли из системы' };
  }
  const u = currentUser();
  assert(u, 'Войдите в систему');
  const db = read();
  if (route === 'groups/' && method === 'GET')
    return groups.filter((g) => u.role !== 'student' || g.id === u.study_group);
  if (route === 'courses/' && method === 'GET')
    return courses
      .filter(
        (c) =>
          u.role === 'admin' ||
          (u.role === 'teacher'
            ? c.teacher === u.id
            : db.tasks.some((t) => t.course === c.id && allowedTask(t, u))),
      )
      .map((c) => ({ ...c, teacher_name: users.find((u) => u.id === c.teacher).name }));
  if (route === 'tasks/' && method === 'GET')
    return Promise.all(db.tasks.filter((t) => allowedTask(t, u)).map((t) => taskData(t, u, db)));
  if (route === 'submissions/' && method === 'GET')
    return Promise.all(
      db.submissions
        .filter(
          (s) =>
            allowedSubmission(s, u, db) &&
            (!url.searchParams.get('task') || s.task === Number(url.searchParams.get('task'))) &&
            (!url.searchParams.get('status') || s.status === url.searchParams.get('status')),
        )
        .map((s) => submissionData(s, db)),
    );
  const taskRoute = route.match(/^tasks\/(\d+)\/(submit\/)?$/);
  const reviewRoute = route.match(/^submissions\/(\d+)\/review\/$/);
  if (taskRoute?.[2] && method === 'POST') {
    const t = db.tasks.find((t) => t.id === Number(taskRoute[1]) && allowedTask(t, u));
    assert(u.role === 'student' && t, 'Задание недоступно');
    assert(t.status === 'published', 'Приём работ по заданию закрыт');
    assert(
      t.allow_late || new Date(t.due_at) >= new Date(),
      'Срок сдачи истёк, поздняя сдача запрещена',
    );
    let s = db.submissions.find((s) => s.task === t.id && s.student === u.id);
    assert(
      !s || s.status === 'returned',
      'Повторная отправка доступна только после возврата на доработку',
    );
    const text = String(body.get('text') || '').trim();
    assert(text.length <= 50000, 'Текст решения слишком длинный');
    const file = body.get('file');
    if (file) {
      assert(file.size <= 10 * 1024 * 1024, 'Максимальный размер файла: 10 МБ');
      assert(
        /\.(pdf|docx|txt|py|xlsx|csv|png|jpe?g|zip)$/i.test(file.name),
        'Допустимы PDF, DOCX, TXT, PY, XLSX, CSV, PNG, JPG, ZIP',
      );
    }
    const keepFile = s?.file_key && body.get('remove_file') !== 'true';
    assert(text || file || keepFile, 'Добавьте текст решения или файл');
    const oldKey = s?.file_key;
    const next = {
      ...(s || {
        id: Math.max(0, ...db.submissions.map((s) => s.id)) + 1,
        task: t.id,
        student: u.id,
        reviews: [],
      }),
      text,
      revision: s ? s.revision + 1 : 1,
      status: 'submitted',
      submitted_at: now(),
      updated_at: now(),
      file_key: file ? crypto.randomUUID() : keepFile ? oldKey : null,
      original_filename: file ? file.name : keepFile ? s.original_filename : '',
    };
    if (file) await fileOp('readwrite', (store) => store.put(file, next.file_key));
    db.submissions = [...db.submissions.filter((s) => s.id !== next.id), next];
    save(db);
    if (oldKey && oldKey !== next.file_key) {
      if (urls.has(oldKey)) {
        URL.revokeObjectURL(urls.get(oldKey));
        urls.delete(oldKey);
      }
      await fileOp('readwrite', (store) => store.delete(oldKey));
    }
    return submissionData(next, db);
  }
  if (reviewRoute && method === 'POST') {
    const s = db.submissions.find((s) => s.id === Number(reviewRoute[1]));
    assert(u.role !== 'student' && s && allowedSubmission(s, u, db), 'Работа недоступна');
    assert(s.status === 'submitted', 'Эта версия работы уже проверена');
    assert(['accepted', 'returned'].includes(body.decision), 'Укажите решение проверки');
    assert(body.decision !== 'returned' || body.comment?.trim(), 'Укажите, что нужно исправить');
    assert((body.comment || '').length <= 10000, 'Комментарий слишком длинный');
    s.reviews.push({
      id: Math.max(0, ...db.submissions.flatMap((s) => s.reviews.map((r) => r.id))) + 1,
      reviewer_name: u.name,
      revision: s.revision,
      decision: body.decision,
      comment: body.comment || '',
      created_at: now(),
    });
    s.status = body.decision;
    s.updated_at = now();
    save(db);
    return submissionData(s, db);
  }
  if (
    (route === 'tasks/' && method === 'POST') ||
    (taskRoute && ['PATCH', 'DELETE'].includes(method))
  ) {
    assert(u.role !== 'student', 'Изменение заданий доступно преподавателю');
    const task = taskRoute
      ? db.tasks.find((t) => t.id === Number(taskRoute[1]) && allowedTask(t, u))
      : null;
    assert(!taskRoute || task, 'Задание недоступно');
    const hasWorks = task && db.submissions.some((s) => s.task === task.id);
    if (method === 'DELETE') {
      assert(!hasWorks, 'У задания есть работы. Переведите его в архив');
      db.tasks = db.tasks.filter((t) => t.id !== task.id);
      save(db);
      return null;
    }
    const values = { ...task, ...body };
    assert(
      typeof values.title === 'string' && values.title.trim() && values.title.length <= 180,
      'Укажите название до 180 символов',
    );
    assert(
      typeof values.description === 'string' && values.description.trim(),
      'Укажите условие задания',
    );
    const course = courses.find((c) => c.id === Number(values.course));
    assert(
      course && (u.role === 'admin' || course.teacher === u.id),
      'Можно создавать задания только по своим дисциплинам',
    );
    assert(
      groups.some((g) => g.id === Number(values.study_group)),
      'Укажите группу',
    );
    assert(['draft', 'published', 'archived'].includes(values.status), 'Укажите состояние задания');
    assert(
      !Number.isNaN(new Date(values.due_at).getTime()),
      'Укажите корректные дату и время сдачи',
    );
    assert(
      !hasWorks || (values.course === task.course && values.study_group === task.study_group),
      'Нельзя менять дисциплину или группу после получения работ',
    );
    const next = {
      id: task?.id || Math.max(0, ...db.tasks.map((t) => t.id)) + 1,
      title: values.title.trim(),
      description: values.description.trim(),
      course: Number(values.course),
      study_group: Number(values.study_group),
      due_at: new Date(values.due_at).toISOString(),
      status: values.status,
      allow_late: Boolean(values.allow_late),
      created_at: task?.created_at || now(),
      updated_at: now(),
    };
    db.tasks = [...db.tasks.filter((t) => t.id !== next.id), next];
    save(db);
    return taskData(next, u, db);
  }
  throw new Error('Операция недоступна в демоверсии');
}
export async function resetDemo() {
  await fileOp('readwrite', (store) => store.clear());
  for (const url of urls.values()) URL.revokeObjectURL(url);
  urls.clear();
  save(initialData());
  sessionStorage.removeItem(SESSION_KEY);
}
