import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { date, taskState, initials } from '../utils';
import { Icon, Badge, ErrorBox, Modal } from './ui';
import ReviewHistory from './ReviewHistory';

export default function TaskDetail({ task, user, onClose, onSaved, onEdit, onReview }) {
  const isStudent = user.role === 'student';
  const sub = task.my_submission;
  const [text, setText] = useState(sub?.text || '');
  const [file, setFile] = useState(null);
  const [removeFile, setRemoveFile] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [works, setWorks] = useState([]);
  const [loading, setLoading] = useState(!isStudent);
  useEffect(() => {
    if (!isStudent)
      api(`submissions/?task=${task.id}`)
        .then(setWorks)
        .catch((e) => setError(e.message))
        .finally(() => setLoading(false));
  }, [task.id]);
  const canSubmit =
    isStudent &&
    task.status === 'published' &&
    (!sub || sub.status === 'returned') &&
    (!task.is_overdue || task.allow_late);
  async function send(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body = new FormData();
      body.append('text', text);
      body.append('remove_file', String(removeFile));
      if (file) body.append('file', file);
      await api(`tasks/${task.id}/submit/`, { method: 'POST', body });
      await onSaved('Работа отправлена на проверку');
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    setBusy(true);
    setError('');
    try {
      await api(`tasks/${task.id}/`, { method: 'DELETE' });
      await onSaved('Задание удалено');
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
      setConfirmDelete(false);
    }
  }
  return (
    <Modal title="Задание" onClose={onClose} wide>
      <div className="detail">
        <div className="row spread">
          <span className="course-tag">{task.course_name}</span>
          <Badge state={isStudent ? taskState(task) : task.status} />
        </div>
        <h2 className="detail-title">{task.title}</h2>
        <div className="detail-meta">
          <span>
            <Icon name="clock" size={17} />
            {date(task.due_at, true)}
          </span>
          <span>
            <Icon name="users" size={17} />
            {task.group_name}
          </span>
          <span>{task.teacher_name}</span>
        </div>
        <p className="pre-wrap description">{task.description}</p>
        <p className="deadline-note">
          {task.allow_late ? 'Поздняя сдача разрешена' : 'После срока сдача закрывается'}
        </p>
        <ErrorBox text={error} />
        {!isStudent && (
          <>
            <div className="row spread section-top">
              <h3>
                Работы студентов <span className="counter">{works.length}</span>
              </h3>
              <button className="btn secondary small" onClick={onEdit}>
                <Icon name="edit" size={16} />
                Изменить
              </button>
            </div>
            {loading ? (
              <p className="muted">Загружаем работы…</p>
            ) : works.length ? (
              <div className="work-list">
                {works.map((s) => (
                  <button key={s.id} className="work-row" onClick={() => onReview(s)}>
                    <span className="avatar tiny">{initials(s.student_name)}</span>
                    <span className="grow">
                      <b>{s.student_name}</b>
                      <small>
                        {date(s.submitted_at, true)} · Версия {s.revision}
                      </small>
                    </span>
                    <Badge state={s.status} />
                    <Icon name="arrow" size={18} />
                  </button>
                ))}
              </div>
            ) : (
              <p className="muted">Пока никто не отправил работу</p>
            )}
            {task.counts?.total === 0 && (
              <div className="delete-area">
                {confirmDelete ? (
                  <div className="row wrap">
                    <span>Удалить задание без возможности восстановления?</span>
                    <button className="btn danger small" disabled={busy} onClick={remove}>
                      Удалить
                    </button>
                    <button className="btn secondary small" onClick={() => setConfirmDelete(false)}>
                      Отмена
                    </button>
                  </div>
                ) : (
                  <button
                    className="text-button danger-text"
                    onClick={() => setConfirmDelete(true)}
                  >
                    Удалить задание
                  </button>
                )}
              </div>
            )}
          </>
        )}
        {isStudent && (
          <>
            <div className="section-top">
              <h3>Моя работа {sub && <span className="counter">Версия {sub.revision}</span>}</h3>
            </div>
            {canSubmit ? (
              <form onSubmit={send} className="form-stack">
                <label>
                  Решение
                  <textarea
                    rows={5}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Текст решения или пояснение к файлу"
                    maxLength={50000}
                  />
                </label>
                {sub?.download_url && !removeFile && (
                  <div className="attached">
                    <a href={sub.download_url} download={sub.original_filename}>
                      <Icon name="paper" size={17} />
                      {sub.original_filename}
                    </a>
                    <button
                      className="text-button"
                      type="button"
                      onClick={() => setRemoveFile(true)}
                    >
                      Убрать
                    </button>
                  </div>
                )}
                <label className="file-input">
                  <Icon name="upload" />
                  <span>
                    {file ? file.name : 'Прикрепить файл'}
                    <small>PDF, DOCX, TXT, PY, XLSX, CSV, изображения или ZIP · до 10 МБ</small>
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.docx,.txt,.py,.xlsx,.csv,.png,.jpg,.jpeg,.zip"
                    onChange={(e) => setFile(e.target.files[0] || null)}
                  />
                </label>
                <button className="btn primary" disabled={busy}>
                  {busy
                    ? 'Отправляем…'
                    : sub
                      ? 'Отправить исправленную работу'
                      : 'Отправить на проверку'}
                  <Icon name="arrow" size={18} />
                </button>
              </form>
            ) : (
              <div className="submitted-content">
                {sub ? (
                  <>
                    <p className="pre-wrap">{sub.text}</p>
                    {sub.download_url && (
                      <a
                        className="file-link"
                        href={sub.download_url}
                        download={sub.original_filename}
                      >
                        <Icon name="paper" />
                        {sub.original_filename}
                      </a>
                    )}
                    <p className="muted">
                      Отправлено {date(sub.submitted_at, true)}
                      {sub.is_late ? ' · После срока' : ''}
                    </p>
                  </>
                ) : (
                  <p>Приём работ закрыт</p>
                )}
              </div>
            )}
            <ReviewHistory reviews={sub?.reviews} />
          </>
        )}
      </div>
    </Modal>
  );
}
