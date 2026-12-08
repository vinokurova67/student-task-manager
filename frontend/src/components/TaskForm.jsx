import React, { useState } from 'react';
import { api } from '../api';
import { Modal, ErrorBox } from './ui';

export default function TaskForm({ task, courses, groups, onClose, onSaved }) {
  const localDate = (v) => {
    const d = new Date(v);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  };
  const [form, setForm] = useState({
    title: task?.title || '',
    description: task?.description || '',
    course: task?.course || courses[0]?.id || '',
    study_group: task?.study_group || groups[0]?.id || '',
    due_at: task ? localDate(task.due_at) : localDate(Date.now() + 86400000),
    status: task?.status || 'draft',
    allow_late: task?.allow_late ?? true,
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const field = (key) => ({
    value: form[key],
    onChange: (e) => setForm({ ...form, [key]: e.target.value }),
  });
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (!form.due_at || Number.isNaN(new Date(form.due_at).getTime()))
        throw new Error('Укажите корректные дату и время сдачи');
      await api(`tasks/${task ? task.id + '/' : ''}`, {
        method: task ? 'PATCH' : 'POST',
        body: {
          ...form,
          course: Number(form.course),
          study_group: Number(form.study_group),
          due_at: new Date(form.due_at).toISOString(),
        },
      });
      await onSaved();
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title={task ? 'Редактировать задание' : 'Новое задание'} onClose={onClose}>
      <form onSubmit={submit} className="form-stack">
        <ErrorBox text={error} />
        <label>
          Название
          <input {...field('title')} required maxLength={180} />
        </label>
        <div className="form-row">
          <label>
            Дисциплина
            <select {...field('course')} required>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Группа
            <select {...field('study_group')} required>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Условие задания
          <textarea
            {...field('description')}
            required
            rows={6}
            placeholder="Требования к результату и формату сдачи"
          />
        </label>
        <div className="form-row">
          <label>
            Срок сдачи
            <input type="datetime-local" {...field('due_at')} required />
          </label>
          <label>
            Состояние
            <select {...field('status')}>
              <option value="draft">Черновик</option>
              <option value="published">Опубликовано</option>
              <option value="archived">В архиве</option>
            </select>
          </label>
        </div>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={form.allow_late}
            onChange={(e) => setForm({ ...form, allow_late: e.target.checked })}
          />
          Принимать работы после срока
        </label>
        <footer className="modal-actions">
          <button type="button" className="btn secondary" onClick={onClose}>
            Отмена
          </button>
          <button className="btn primary" disabled={busy || !courses.length || !groups.length}>
            {busy ? 'Сохраняем…' : 'Сохранить задание'}
          </button>
        </footer>
        {(!courses.length || !groups.length) && (
          <p className="error">Сначала добавьте дисциплину и группу через администратора</p>
        )}
      </form>
    </Modal>
  );
}
