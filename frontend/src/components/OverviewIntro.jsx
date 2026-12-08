import React from 'react';
import { Icon } from './ui';
import { date } from '../utils';

export default function OverviewIntro({
  user,
  teacher,
  active,
  courses,
  pending,
  onTasks,
  onWork,
  onCourse,
  onOpen,
}) {
  const todo = active.filter(
    (t) => !t.my_submission || t.my_submission.status === 'returned',
  ).length;
  const nearest = [...active]
    .filter(
      (t) =>
        !t.is_overdue && (teacher || !t.my_submission || t.my_submission.status === 'returned'),
    )
    .sort((a, b) => new Date(a.due_at) - new Date(b.due_at))[0];
  return (
    <section className="overview-mosaic" aria-label="Главное">
      <div className="home-banners">
        <section className="home-banner-primary">
          <h2>{teacher ? 'Проверка работ' : 'Задания группы'}</h2>
          <p>{teacher ? `На проверке: ${pending.length}` : `К выполнению: ${todo}`}</p>
          <button
            className="banner-action"
            onClick={teacher && pending.length ? onWork : () => onTasks()}
          >
            {teacher && pending.length ? 'Проверить работы' : 'Открыть задания'}
            <Icon name="arrow" size={18} />
          </button>
        </section>
        <section className="home-banner-deadline">
          <span className="muted">Ближайший срок</span>
          {nearest ? (
            <>
              <div className="home-date">
                <span>{new Date(nearest.due_at).getDate()}</span>
                <span>
                  {new Date(nearest.due_at)
                    .toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })
                    .split(' ')
                    .slice(1)
                    .join(' ')}
                  <small>
                    {new Date(nearest.due_at).toLocaleTimeString('ru-RU', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </small>
                </span>
              </div>
              <h2>{nearest.title}</h2>
              <button className="text-button" onClick={() => onOpen(nearest.id)}>
                Открыть задание
                <Icon name="arrow" size={16} />
              </button>
            </>
          ) : (
            <p className="home-no-deadline">Ближайших сроков нет</p>
          )}
        </section>
      </div>
      <div className="home-subjects">
        <button className="home-directory" onClick={() => onCourse()}>
          <h3>Дисциплины</h3>
          <span>
            {courses.length}
            <Icon name="arrow" size={18} />
          </span>
        </button>
        {courses.slice(0, 3).map((c, i) => (
          <button className={`home-subject subject-${i}`} key={c.id} onClick={() => onCourse(c.id)}>
            <h3>{c.name}</h3>
            <span>
              Заданий: {active.filter((t) => t.course === c.id).length}
              <Icon name="arrow" size={16} />
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function StudyRail({ active, submissions, onOpen, onWork }) {
  const next = [...active]
    .filter((t) => !t.is_overdue)
    .sort((a, b) => new Date(a.due_at) - new Date(b.due_at))
    .slice(0, 4);
  const reviews = submissions
    .filter((s) => s.reviews.length)
    .sort((a, b) => new Date(b.reviews[0].created_at) - new Date(a.reviews[0].created_at))
    .slice(0, 2);
  return (
    <aside className="study-rail">
      <section className="rail-dates">
        <h2>Сроки сдачи</h2>
        {next.length ? (
          next.map((t) => (
            <button className="deadline-row" key={t.id} onClick={() => onOpen(t.id)}>
              <span className="deadline-day">
                {new Date(t.due_at).getDate()}
                <small>{new Date(t.due_at).toLocaleDateString('ru-RU', { month: 'short' })}</small>
              </span>
              <span>
                <b>{t.title}</b>
                <small>{t.course_name}</small>
              </span>
            </button>
          ))
        ) : (
          <p className="muted">Ближайших сроков нет</p>
        )}
      </section>
      {reviews.length > 0 && (
        <section className="rail-feedback">
          <h2>Последние проверки</h2>
          {reviews.map((s) => (
            <button key={s.id} onClick={onWork}>
              <b>{s.task_title}</b>
              <span>{s.reviews[0].comment || 'Работа принята'}</span>
              <small>{date(s.reviews[0].created_at)}</small>
            </button>
          ))}
        </section>
      )}
    </aside>
  );
}
