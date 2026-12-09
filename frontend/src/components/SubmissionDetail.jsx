import React, { useState } from 'react';
import { api } from '../api';
import { date } from '../utils';
import { Icon, Badge, ErrorBox, Modal } from './ui';
import ReviewHistory from './ReviewHistory';

export default function SubmissionDetail({ submission, user, onClose, onSaved }) {
  const [decision, setDecision] = useState('accepted');
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api(`submissions/${submission.id}/review/`, {
        method: 'POST',
        body: { decision, comment },
      });
      await onSaved('Результат проверки сохранён');
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="Работа студента" onClose={onClose} wide>
      <div className="detail">
        <div className="row spread">
          <span className="course-tag">{submission.course_name}</span>
          <Badge state={submission.status} />
        </div>
        <h2 className="detail-title">{submission.task_title}</h2>
        <div className="detail-meta">
          <span>{submission.student_name}</span>
          <span>{submission.group_name}</span>
          <span>Версия {submission.revision}</span>
        </div>
        <p className="muted">
          Отправлено {date(submission.submitted_at, true)}
          {submission.is_late ? ' · После срока' : ''}
        </p>
        <p className="pre-wrap description">{submission.text || 'Решение в прикреплённом файле'}</p>
        {submission.download_url && (
          <a
            className="file-link"
            href={submission.download_url}
            download={submission.original_filename}
          >
            <Icon name="paper" />
            {submission.original_filename}
          </a>
        )}
        {user.role !== 'student' && submission.status === 'submitted' && (
          <form onSubmit={submit} className="form-stack review-form">
            <h3>Проверка</h3>
            <ErrorBox text={error} />
            <div className="decision-options">
              {[
                ['accepted', 'Принять работу'],
                ['returned', 'Вернуть на доработку'],
              ].map(([value, label]) => (
                <label className={decision === value ? 'selected' : ''} key={value}>
                  <input
                    type="radio"
                    name="decision"
                    value={value}
                    checked={decision === value}
                    onChange={() => setDecision(value)}
                  />
                  {label}
                </label>
              ))}
            </div>
            <label>
              Комментарий {decision === 'returned' ? '(обязательно)' : ''}
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={4}
                required={decision === 'returned'}
                maxLength={10000}
              />
            </label>
            <button className="btn primary" disabled={busy}>
              {busy ? 'Сохраняем…' : 'Сохранить результат'}
              <Icon name="check" size={18} />
            </button>
          </form>
        )}
        <ReviewHistory reviews={submission.reviews} />
      </div>
    </Modal>
  );
}
