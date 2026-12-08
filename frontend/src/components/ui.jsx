import React, { useEffect, useRef } from 'react';
import { states } from '../utils';

const icons = {
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  tasks: 'M9 5h12 M9 12h12 M9 19h12 M3 5l1 1 2-2 M3 12l1 1 2-2 M3 19l1 1 2-2',
  book: 'M4 3h7a3 3 0 0 1 3 3v15a4 4 0 0 0-4-2H4z M14 6a3 3 0 0 1 3-3h4v16h-4a3 3 0 0 0-3 2',
  check: 'M5 12l4 4L19 6',
  clock: 'M12 8v5l3 2 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  arrow: 'M5 12h14 M14 7l5 5-5 5',
  plus: 'M12 5v14 M5 12h14',
  logout: 'M9 5H4v14h5 M10 12h11 M16 7l5 5-5 5',
  close: 'M6 6l12 12 M6 18L18 6',
  search: 'M21 21l-5-5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
  paper: 'M14 3H5v18h14V8z M14 3v6h5 M8 13h8 M8 17h5',
  upload: 'M12 16V3 M7 8l5-5 5 5 M4 16v5h16v-5',
  users:
    'M16 21v-3a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v3 M22 21v-3a4 4 0 0 0-3-4 M13 6a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M17 2a4 4 0 0 1 0 8',
  edit: 'M16 3l5 5-12 12H4v-5z M13 6l5 5',
};
export function Icon({ name, size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={icons[name] || icons.paper} />
    </svg>
  );
}
export function Badge({ state }) {
  const [label, color] = states[state] || states.missing;
  return (
    <span className={`badge ${color}`}>
      <i />
      {label}
    </span>
  );
}
export function Empty({ title = 'Здесь пока ничего нет', text = 'Попробуйте изменить фильтры' }) {
  return (
    <div className="empty">
      <Icon name="paper" size={36} />
      <h3>{title}</h3>
      {text && <p>{text}</p>}
    </div>
  );
}
export function ErrorBox({ text }) {
  return (
    text && (
      <div className="error" role="alert">
        {text}
      </div>
    )
  );
}

export function Modal({ title, onClose, children, wide = false }) {
  const container = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    container.current?.focus();
    const handle = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab') {
        const nodes = container.current.querySelectorAll(
          'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href]',
        );
        if (!nodes.length) return;
        if (
          e.shiftKey &&
          (document.activeElement === nodes[0] || document.activeElement === container.current)
        ) {
          e.preventDefault();
          nodes[nodes.length - 1].focus();
        } else if (!e.shiftKey && document.activeElement === nodes[nodes.length - 1]) {
          e.preventDefault();
          nodes[0].focus();
        }
      }
    };
    document.addEventListener('keydown', handle);
    return () => {
      document.body.style.overflow = oldOverflow;
      document.removeEventListener('keydown', handle);
      previous?.focus();
    };
  }, []);
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <section
        className={`modal ${wide ? 'wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        ref={container}
      >
        <header className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Закрыть">
            <Icon name="close" />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}
