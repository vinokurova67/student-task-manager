import React from 'react';
import { date } from '../utils';
import { Badge } from './ui';

export default function ReviewHistory({ reviews }) {
  return (
    reviews?.length > 0 && (
      <section className="history">
        <h3>История проверки</h3>
        {reviews.map((r) => (
          <div className="history-item" key={r.id}>
            <div className="row spread">
              <Badge state={r.decision} />
              <small className="muted">
                Версия {r.revision} · {date(r.created_at, true)}
              </small>
            </div>
            {r.comment && <p className="pre-wrap">{r.comment}</p>}
            <small className="muted">{r.reviewer_name}</small>
          </div>
        ))}
      </section>
    )
  );
}
