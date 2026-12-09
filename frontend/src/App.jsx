import React, { useEffect, useState } from 'react';
import { api } from './api';
import { states, roles, date, taskState, initials } from './utils';
import { Icon, Badge, Empty, ErrorBox } from './components/ui';
import Login from './components/Login';
import TaskForm from './components/TaskForm';
import TaskDetail from './components/TaskDetail';
import SubmissionDetail from './components/SubmissionDetail';
import OverviewIntro, { StudyRail } from './components/OverviewIntro';

export default function App() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [error, setError] = useState('');
  const [tasks, setTasks] = useState([]);
  const [courses, setCourses] = useState([]);
  const [groups, setGroups] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [page, setPage] = useState('overview');
  const [search, setSearch] = useState('');
  const [course, setCourse] = useState('');
  const [filter, setFilter] = useState('active');
  const [sort, setSort] = useState('due');
  const [subFilter, setSubFilter] = useState('');
  const [modal, setModal] = useState(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState('');
  const teacher = user?.role !== 'student';
  useEffect(() => {
    api('session/')
      .then((data) => setUser(data.user))
      .catch((e) => setError(e.message))
      .finally(() => setBooting(false));
  }, []);
  async function load(message) {
    setLoading(true);
    setError('');
    try {
      const [t, c, g, s] = await Promise.all([
        api('tasks/'),
        api('courses/'),
        api('groups/'),
        api('submissions/'),
      ]);
      setTasks(t);
      setCourses(c);
      setGroups(g);
      setSubmissions(s);
      if (message && typeof message === 'string') setToast(message);
    } catch (e) {
      setError(e.message);
      throw e;
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    if (user) load().catch(() => {});
  }, [user?.id]);
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => setToast(''), 4000);
      return () => clearTimeout(timer);
    }
  }, [toast]);
  function navigate(p) {
    setPage(p);
    setSearch('');
    setCourse('');
    setFilter('active');
    setSubFilter('');
  }
  async function signOut() {
    try {
      await api('logout/', { method: 'POST' });
      setUser(null);
      setTasks([]);
      setCourses([]);
      setSubmissions([]);
      setModal(null);
      setError('');
      navigate('overview');
    } catch (e) {
      setError(e.message);
    }
  }
  if (booting) return <div className="boot">Загружаем личный кабинет…</div>;
  if (!user)
    return (
      <>
        {error && (
          <div className="boot-error">
            <ErrorBox text={error} />
            <button className="btn secondary" onClick={() => window.location.reload()}>
              Повторить подключение
            </button>
          </div>
        )}
        <Login onLogin={setUser} />
      </>
    );
  const active = tasks.filter((t) => t.status === 'published');
  const pending = submissions.filter((s) => s.status === 'submitted');
  let displayed = tasks.filter(
    (t) =>
      (page === 'overview'
        ? t.status === 'published'
        : filter === 'active'
          ? t.status !== 'archived'
          : true) &&
      (!course || t.course === Number(course)) &&
      (!search || (t.title + ' ' + t.course_name).toLowerCase().includes(search.toLowerCase())),
  );
  if (page === 'tasks' && filter !== 'active' && filter !== 'all')
    displayed = displayed.filter((t) =>
      teacher
        ? t.status === filter
        : filter === 'todo'
          ? ['missing', 'returned', 'overdue'].includes(taskState(t)) && t.status === 'published'
          : taskState(t) === filter,
    );
  displayed.sort((a, b) =>
    sort === 'title'
      ? a.title.localeCompare(b.title, 'ru')
      : sort === 'new'
        ? new Date(b.created_at) - new Date(a.created_at)
        : new Date(a.due_at) - new Date(b.due_at),
  );
  const shownSubs = submissions.filter(
    (s) =>
      (!subFilter || s.status === subFilter) &&
      (!search ||
        (s.student_name + ' ' + s.task_title).toLowerCase().includes(search.toLowerCase())),
  );
  const titles = {
    overview: 'Обзор',
    tasks: 'Задания',
    submissions: teacher ? 'Работы студентов' : 'Мои работы',
    courses: 'Дисциплины',
  };
  return (
    <div className="app">
      <aside className="sidebar">
        <a
          className="brand"
          href={import.meta.env.BASE_URL}
          onClick={(e) => {
            e.preventDefault();
            navigate('overview');
          }}
        >
          <span className="brand-icon">
            <Icon name="check" size={25} />
          </span>
          <span>Учебные задачи</span>
        </a>
        <nav>
          {[
            ['overview', 'grid', 'Обзор'],
            ['tasks', 'tasks', 'Задания'],
            ['submissions', 'paper', titles.submissions],
            ['courses', 'book', 'Дисциплины'],
          ].map(([key, icon, label]) => (
            <button
              className={page === key ? 'active' : ''}
              key={key}
              onClick={() => navigate(key)}
            >
              <Icon name={icon} />
              <span>{label}</span>
              {key === 'submissions' && pending.length > 0 && (
                <span className="nav-count">{pending.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="user">
          <span className="avatar">{initials(user.name)}</span>
          <span className="grow">
            <b>{user.name}</b>
            <small>{roles[user.role]}</small>
          </span>
          <button className="icon-btn" aria-label="Выйти" onClick={signOut}>
            <Icon name="logout" size={18} />
          </button>
        </div>
      </aside>
      <div className="main">
        {user.is_staff && import.meta.env.VITE_DEMO !== 'true' && (
          <div className="admin-access">
            <a className="admin-link" href="/admin/" target="_blank" rel="noreferrer">
              Администрирование
              <Icon name="arrow" size={15} />
            </a>
          </div>
        )}
        <main className={page === 'overview' ? 'content overview-content' : 'content'}>
          <ErrorBox text={error} />
          {error && (
            <button className="btn secondary small" onClick={() => load().catch(() => {})}>
              Повторить загрузку
            </button>
          )}
          <div className="page-head">
            <div>
              <h1>{titles[page]}</h1>
            </div>
            {teacher && ['overview', 'tasks'].includes(page) && (
              <button className="btn primary" onClick={() => setModal({ type: 'form' })}>
                <Icon name="plus" size={18} />
                Новое задание
              </button>
            )}
          </div>
          {page === 'overview' && (
            <OverviewIntro
              user={user}
              teacher={teacher}
              active={active}
              courses={courses}
              pending={pending}
              onTasks={(state = 'active') => {
                navigate('tasks');
                setFilter(state);
              }}
              onWork={() => {
                navigate('submissions');
                setSubFilter('submitted');
              }}
              onCourse={(id) => {
                if (id === undefined) {
                  navigate('courses');
                  return;
                }
                navigate('tasks');
                setCourse(String(id));
              }}
              onOpen={(id) => setModal({ type: 'task', id })}
            />
          )}
          {['overview', 'tasks'].includes(page) && (
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2>
                    {page === 'overview' ? 'Ближайшие задания' : 'Найдено'}
                    <span className="counter">
                      {page === 'overview' ? active.length : displayed.length}
                    </span>
                  </h2>
                </div>
                {page === 'overview' && (
                  <button className="text-button" onClick={() => navigate('tasks')}>
                    Все задания
                    <Icon name="arrow" size={16} />
                  </button>
                )}
              </div>
              {page === 'tasks' && (
                <div className="filters">
                  <div className="search">
                    <Icon name="search" size={18} />
                    <input
                      aria-label="Поиск заданий"
                      placeholder="Найти задание…"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                  <select
                    aria-label="Дисциплина"
                    value={course}
                    onChange={(e) => setCourse(e.target.value)}
                  >
                    <option value="">Все дисциплины</option>
                    {courses.map((c) => (
                      <option value={c.id} key={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Состояние задания"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  >
                    <option value="active">Текущие задания</option>
                    <option value="all">Все состояния</option>
                    {(teacher
                      ? [
                          ['draft', 'Черновики'],
                          ['published', 'Опубликованные'],
                          ['archived', 'В архиве'],
                        ]
                      : [
                          ['todo', 'К выполнению'],
                          ['submitted', 'На проверке'],
                          ['returned', 'На доработке'],
                          ['accepted', 'Принято'],
                          ['overdue', 'Срок прошёл'],
                        ]
                    ).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Сортировка"
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                  >
                    <option value="due">Ближайший срок</option>
                    <option value="new">Сначала новые</option>
                    <option value="title">По названию</option>
                  </select>
                </div>
              )}
              {loading ? (
                <div className="empty">Загружаем задания…</div>
              ) : displayed.length ? (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Задание</th>
                        <th>{teacher ? 'Группа' : 'Преподаватель'}</th>
                        <th>Срок сдачи</th>
                        <th>{teacher ? 'Работы' : 'Состояние'}</th>
                        <th>
                          <span className="sr-only">Открыть</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {displayed.map((t, i) => (
                        <tr key={t.id}>
                          <td>
                            <button
                              className="task-title"
                              onClick={() => setModal({ type: 'task', id: t.id })}
                            >
                              <span className={`task-icon tone-${i % 4}`}>
                                <Icon name="paper" />
                              </span>
                              <span>
                                <b>{t.title}</b>
                                <small>
                                  {t.course_name}
                                  {teacher && t.status !== 'published'
                                    ? ` · ${states[t.status][0]}`
                                    : ''}
                                </small>
                              </span>
                            </button>
                          </td>
                          <td className="secondary-cell">
                            {teacher ? t.group_name : t.teacher_name}
                          </td>
                          <td>
                            <span className={t.is_overdue && !t.my_submission ? 'late-date' : ''}>
                              {date(t.due_at)}
                            </span>
                            <small className="muted time-cell">
                              {new Date(t.due_at).toLocaleTimeString('ru-RU', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </small>
                          </td>
                          <td>
                            {teacher ? (
                              <span className="works-count">
                                <b>{t.counts?.total || 0}</b> / {t.counts?.students || 0}
                                <small>{t.counts?.submitted || 0} на проверке</small>
                              </span>
                            ) : (
                              <Badge state={taskState(t)} />
                            )}
                          </td>
                          <td>
                            <button
                              className="icon-btn open-task"
                              aria-label={`Открыть: ${t.title}`}
                              onClick={() => setModal({ type: 'task', id: t.id })}
                            >
                              <Icon name="arrow" size={18} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <Empty
                  title="Заданий пока нет"
                  text={teacher ? 'Создайте задание или измените фильтры' : ''}
                />
              )}
            </section>
          )}
          {page === 'overview' && (
            <StudyRail
              teacher={teacher}
              active={active}
              submissions={submissions}
              onOpen={(id) => setModal({ type: 'task', id })}
              onWork={() => navigate('submissions')}
            />
          )}
          {page === 'submissions' && (
            <section className="panel">
              <div className="filters">
                <div className="search">
                  <Icon name="search" size={18} />
                  <input
                    aria-label="Поиск работ"
                    placeholder={teacher ? 'Задание или студент…' : 'Найти работу…'}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <select
                  aria-label="Состояние работы"
                  value={subFilter}
                  onChange={(e) => setSubFilter(e.target.value)}
                >
                  <option value="">Все работы</option>
                  {['submitted', 'returned', 'accepted'].map((s) => (
                    <option value={s} key={s}>
                      {states[s][0]}
                    </option>
                  ))}
                </select>
              </div>
              {loading ? (
                <div className="empty">Загружаем работы…</div>
              ) : shownSubs.length ? (
                <div className="submission-grid">
                  {shownSubs.map((s) => (
                    <button
                      className="submission-card"
                      key={s.id}
                      onClick={() => setModal({ type: 'submission', id: s.id })}
                    >
                      <div className="row spread">
                        <span className="course-tag">{s.course_name}</span>
                        <Badge state={s.status} />
                      </div>
                      <h3>{s.task_title}</h3>
                      {teacher && (
                        <div className="row">
                          <span className="avatar tiny">{initials(s.student_name)}</span>
                          <span>{s.student_name}</span>
                        </div>
                      )}
                      <footer>
                        <span>
                          {date(s.submitted_at, true)} · Версия {s.revision}
                          {s.is_late ? ' · После срока' : ''}
                        </span>
                        <Icon name="arrow" size={18} />
                      </footer>
                    </button>
                  ))}
                </div>
              ) : (
                <Empty
                  title="Работ пока нет"
                  text={teacher ? '' : 'Отправьте решение со страницы задания'}
                />
              )}
            </section>
          )}
          {page === 'courses' && (
            <div className="course-grid">
              {courses.map((c, i) => {
                const count = tasks.filter(
                  (t) => t.course === c.id && t.status === 'published',
                ).length;
                return (
                  <button
                    className="course-card"
                    key={c.id}
                    onClick={() => {
                      navigate('tasks');
                      setCourse(String(c.id));
                    }}
                  >
                    <span className={`course-icon tone-${i % 4}`}>
                      <Icon name="book" size={27} />
                    </span>
                    <h2>{c.name}</h2>
                    {user.role !== 'teacher' && <p>{c.teacher_name}</p>}
                    <footer>
                      <span>Активных заданий: {count}</span>
                      <Icon name="arrow" size={18} />
                    </footer>
                  </button>
                );
              })}
              {!courses.length && <Empty title="Дисциплин пока нет" text="" />}
            </div>
          )}
        </main>
      </div>
      {modal?.type === 'form' && (
        <TaskForm
          task={tasks.find((t) => t.id === modal.id)}
          courses={courses}
          groups={groups}
          onClose={() => setModal(null)}
          onSaved={() => load('Задание сохранено')}
        />
      )}
      {modal?.type === 'task' && tasks.find((t) => t.id === modal.id) && (
        <TaskDetail
          key={modal.id}
          task={tasks.find((t) => t.id === modal.id)}
          user={user}
          onClose={() => setModal(null)}
          onSaved={load}
          onEdit={() => setModal({ type: 'form', id: modal.id })}
          onReview={(s) => setModal({ type: 'submission', id: s.id })}
        />
      )}
      {modal?.type === 'submission' && submissions.find((s) => s.id === modal.id) && (
        <SubmissionDetail
          key={modal.id}
          submission={submissions.find((s) => s.id === modal.id)}
          user={user}
          onClose={() => setModal(null)}
          onSaved={load}
        />
      )}
      {toast && (
        <div className="toast" role="status">
          <Icon name="check" />
          {toast}
        </div>
      )}
    </div>
  );
}
