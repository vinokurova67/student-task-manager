import React, { useState } from 'react';
import { api } from '../api';
import { Icon, ErrorBox } from './ui';

export default function Login({ onLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await api('login/', {
        method: 'POST',
        body: { username, password },
      });
      onLogin(data.user);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="login-page">
      <div className="login-story">
        <a className="brand" href={import.meta.env.BASE_URL}>
          <span className="brand-icon">
            <Icon name="check" size={27} />
          </span>
          Учебные задачи
        </a>
      </div>
      <main className="login-panel">
        <form onSubmit={submit} className="login-form">
          <h2>Вход</h2>
          <ErrorBox text={error} />
          <label>
            Логин
            <input
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              maxLength={150}
            />
          </label>
          <label>
            Пароль
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
          <button className="btn primary full" disabled={busy}>
            {busy ? 'Входим…' : 'Войти'}
            <Icon name="arrow" />
          </button>
          <div className="demo-box">
            <b>Демодоступ</b>
            <p>Подставить данные для входа:</p>
            <div className="demo-buttons">
              {[
                ['student', 'Студент'],
                ['teacher', 'Преподаватель'],
                ['admin', 'Администратор'],
              ].map(([login, label]) => (
                <button
                  type="button"
                  key={login}
                  onClick={() => {
                    setUsername(login);
                    setPassword('StudyDemo2026!');
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </form>
      </main>
    </div>
  );
}
