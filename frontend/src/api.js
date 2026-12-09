let csrfToken = '';

function errorText(value) {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(errorText).join(' ');
  if (value && typeof value === 'object')
    return Object.entries(value)
      .map(([key, val]) => {
        const labels = {
          title: 'Название',
          description: 'Условие',
          due_at: 'Срок',
          course: 'Дисциплина',
          study_group: 'Группа',
          text: 'Решение',
          file: 'Файл',
          comment: 'Комментарий',
          decision: 'Решение',
        };
        return `${labels[key] ? labels[key] + ': ' : ''}${errorText(val)}`;
      })
      .join(' ');
  return 'Не удалось выполнить запрос';
}

export async function api(path, options = {}) {
  if (import.meta.env.VITE_DEMO === 'true') {
    const { demoApi } = await import('./demo/api.js');
    return demoApi(path, options);
  }
  const { body, method = 'GET' } = options;
  const multipart = body instanceof FormData;
  let response;
  try {
    response = await fetch(`/api/${path}`, {
      method,
      credentials: 'same-origin',
      headers: {
        'X-CSRFToken': csrfToken,
        ...(body && !multipart ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: multipart ? body : JSON.stringify(body) } : {}),
    });
  } catch {
    throw new Error('Нет соединения с сервером. Попробуйте ещё раз');
  }
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) throw new Error(data ? errorText(data) : `Ошибка сервера (${response.status})`);
  if (data?.csrfToken) csrfToken = data.csrfToken;
  return data;
}
