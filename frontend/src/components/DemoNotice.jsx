import React, { useState } from 'react';

export default function DemoNotice() {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function reset() {
    setBusy(true);
    try {
      const { resetDemo } = await import('../demo/api.js');
      await resetDemo();
      window.location.reload();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }
  return (
    <div className="demo-notice" role="region" aria-label="Демонстрационная версия">
      <span>{error || 'Демоверсия · Изменения хранятся только в этом браузере'}</span>
      {confirm ? (
        <span className="demo-reset-actions">
          <span>Удалить изменения и вернуть примеры?</span>
          <button onClick={reset} disabled={busy}>
            {busy ? 'Сбрасываем…' : 'Вернуть примеры'}
          </button>
          <button onClick={() => setConfirm(false)} disabled={busy}>
            Отмена
          </button>
        </span>
      ) : (
        <button onClick={() => setConfirm(true)}>Сбросить демоданные</button>
      )}
    </div>
  );
}
